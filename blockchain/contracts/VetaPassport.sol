// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * VetaPassport
 * @dev Trazabilidad de lotes de material (minería -> fabricación -> obra -> reciclaje).
 *  - Roles: productores crean lotes, handlers los reciben/procesan, certificadores
 *    emiten certificaciones y recicladores cierran el ciclo.
 *  - Traspaso en dos pasos (initiate / accept): la custodia solo cambia cuando el
 *    receptor la acepta.
 *  - Historial de custodia completo on-chain, paginado.
 *  - Reportes de ubicación (GPS) por el dueño o por quien lo trae en tránsito.
 *  - Lotes divisibles (split) y combinables (merge) con árbol de procedencia (parents).
 *  - Documentos off-chain referenciados por hash + URI (ej. ipfs://CID). Los hijos de
 *    un split heredan la URI del padre (no se copia, para ahorrar gas): seguir `parents`.
 */
contract VetaPassport is AccessControl, Pausable {
    // Roles
    // ========================================================================

    bytes32 public constant PRODUCER_ROLE = keccak256("PRODUCER_ROLE");
    bytes32 public constant HANDLER_ROLE = keccak256("HANDLER_ROLE");
    bytes32 public constant CERTIFIER_ROLE = keccak256("CERTIFIER_ROLE");
    bytes32 public constant RECYCLER_ROLE = keccak256("RECYCLER_ROLE");
    bytes32 public constant PAUSER_ROLE = keccak256("PAUSER_ROLE");

    // Límites (evitan transacciones que no quepan en un bloque)
    // ========================================================================

    uint256 public constant MAX_SPLIT = 20;
    uint256 public constant MAX_MERGE = 20;
    uint256 public constant MAX_PAGE = 100;

    // Tipos
    // ========================================================================

    enum Status {
        Created,
        InTransit,
        Received,
        Processed,
        Installed,
        Decommissioned,
        Recycled,
        Consumed
    }

    struct Lot {
        address owner;
        address pendingOwner;
        uint64 createdAt;
        Status status;
        Status statusBeforeTransfer;
        uint256 quantity;
        bytes32 materialType;
        bytes32 docHash;
        string uri;
        uint256[] parents;
    }

    struct CustodyRecord {
        address actor;
        address counterparty;
        Status status;
        uint64 timestamp;
        bytes32 dataHash;
    }

    // Coordenadas en microgrados (grados * 1e6)
    struct LocationRecord {
        address actor;
        int32 lat;
        int32 lng;
        uint64 timestamp;
        bytes32 label;
    }

    struct Certification {
        address certifier;
        bytes32 docHash;
        uint64 issuedAt;
        uint64 validUntil;
        bool revoked;
    }

    // Estado
    // ========================================================================

    uint256 public nextId = 1;
    mapping(uint256 => Lot) private _lots;
    mapping(uint256 => CustodyRecord[]) private _history;
    mapping(uint256 => Certification[]) private _certifications;
    mapping(uint256 => LocationRecord[]) private _locations;
    mapping(address => uint256) public recycledCount;

    // Eventos
    // ========================================================================

    event LotRegistered(uint256 indexed id, address indexed producer, bytes32 materialType, uint256 quantity, bytes32 docHash, string uri);
    event TransferInitiated(uint256 indexed id, address indexed from, address indexed to);
    event TransferCancelled(uint256 indexed id, address indexed from, address indexed to);
    event TransferAccepted(uint256 indexed id, address indexed from, address indexed to);
    event StatusUpdated(uint256 indexed id, address indexed actor, Status status, bytes32 dataHash);
    event LotSplit(uint256 indexed parentId, uint256[] childIds, uint256[] quantities);
    event LotsMerged(uint256 indexed newId, uint256[] parentIds);
    event LotRecycled(uint256 indexed id, address indexed recycler, bytes32 dataHash);
    event LocationReported(uint256 indexed id, address indexed actor, int32 lat, int32 lng, bytes32 label);
    event Certified(uint256 indexed id, uint256 indexed index, address indexed certifier, bytes32 docHash, uint64 validUntil);
    event CertificationRevoked(uint256 indexed id, uint256 indexed index, address indexed by);

    // Errores
    // ========================================================================

    error LotNotFound(uint256 id);
    error NotLotOwner(uint256 id, address caller);
    error LotInactive(uint256 id);
    error TransferPending(uint256 id);
    error NoPendingTransfer(uint256 id);
    error NotPendingOwner(uint256 id, address caller);
    error InvalidRecipient(address to);
    error InvalidQuantity();
    error InvalidStatus(Status status);
    error InvalidItemCount(uint256 count);
    error DuplicateLot(uint256 id);
    error NotDecommissioned(uint256 id);
    error InvalidValidity();
    error CertificationNotFound(uint256 id, uint256 index);
    error AlreadyRevoked(uint256 id, uint256 index);
    error NotCertifier(address caller);
    error PageTooLarge(uint256 limit);
    error InvalidCoordinates(int32 lat, int32 lng);

    // Constructor
    // ========================================================================

    constructor(address admin) {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(PAUSER_ROLE, admin);
    }

    // Modificadores
    // ========================================================================

    modifier lotExists(uint256 id) {
        if (id == 0 || id >= nextId) revert LotNotFound(id);
        _;
    }

    modifier onlyLotOwner(uint256 id) {
        if (_lots[id].owner != msg.sender) revert NotLotOwner(id, msg.sender);
        _;
    }

    // Registro
    // ========================================================================

    function registerLot(
        bytes32 materialType,
        uint256 quantity,
        bytes32 docHash,
        string calldata uri
    ) external onlyRole(PRODUCER_ROLE) whenNotPaused returns (uint256 id) {
        if (quantity == 0) revert InvalidQuantity();
        id = _newLot(msg.sender, materialType, quantity, docHash, uri);
        emit LotRegistered(id, msg.sender, materialType, quantity, docHash, uri);
    }

    // Custodia
    // ========================================================================

    function initiateTransfer(uint256 id, address to)
        external
        whenNotPaused
        lotExists(id)
        onlyLotOwner(id)
    {
        Lot storage lot = _lots[id];
        _requireActive(id, lot);
        if (lot.pendingOwner != address(0)) revert TransferPending(id);
        if (to == address(0) || to == msg.sender || !isActor(to)) revert InvalidRecipient(to);

        lot.pendingOwner = to;
        lot.statusBeforeTransfer = lot.status;
        lot.status = Status.InTransit;
        _record(id, to, Status.InTransit, bytes32(0));
        emit TransferInitiated(id, msg.sender, to);
    }

    function cancelTransfer(uint256 id) external whenNotPaused lotExists(id) onlyLotOwner(id) {
        Lot storage lot = _lots[id];
        address to = lot.pendingOwner;
        if (to == address(0)) revert NoPendingTransfer(id);

        lot.pendingOwner = address(0);
        lot.status = lot.statusBeforeTransfer;
        _record(id, to, lot.status, bytes32(0));
        emit TransferCancelled(id, msg.sender, to);
    }

    function acceptTransfer(uint256 id) external whenNotPaused lotExists(id) {
        Lot storage lot = _lots[id];
        if (lot.pendingOwner == address(0)) revert NoPendingTransfer(id);
        if (lot.pendingOwner != msg.sender) revert NotPendingOwner(id, msg.sender);
        // El receptor pudo perder su rol mientras el lote estaba en tránsito
        if (!isActor(msg.sender)) revert InvalidRecipient(msg.sender);

        address from = lot.owner;
        lot.owner = msg.sender;
        lot.pendingOwner = address(0);
        // Un lote dado de baja sigue de baja al llegar al reciclador
        lot.status = lot.statusBeforeTransfer == Status.Decommissioned ? Status.Decommissioned : Status.Received;
        _record(id, from, lot.status, bytes32(0));
        emit TransferAccepted(id, from, msg.sender);
    }

    // Ciclo de vida
    // ========================================================================

    function updateStatus(uint256 id, Status status, bytes32 dataHash)
        external
        whenNotPaused
        lotExists(id)
        onlyLotOwner(id)
    {
        Lot storage lot = _lots[id];
        _requireActive(id, lot);
        if (lot.pendingOwner != address(0)) revert TransferPending(id);
        // Dado de baja es terminal: solo queda reciclarlo
        if (lot.status == Status.Decommissioned) revert InvalidStatus(lot.status);
        if (status != Status.Processed && status != Status.Installed && status != Status.Decommissioned) {
            revert InvalidStatus(status);
        }
        lot.status = status;
        _record(id, address(0), status, dataHash);
        emit StatusUpdated(id, msg.sender, status, dataHash);
    }

    function recycle(uint256 id, bytes32 dataHash)
        external
        onlyRole(RECYCLER_ROLE)
        whenNotPaused
        lotExists(id)
        onlyLotOwner(id)
    {
        Lot storage lot = _lots[id];
        if (lot.status != Status.Decommissioned) revert NotDecommissioned(id);
        lot.status = Status.Recycled;
        recycledCount[msg.sender]++;
        _record(id, address(0), Status.Recycled, dataHash);
        emit LotRecycled(id, msg.sender, dataHash);
    }

    // Ubicación
    // ========================================================================

    function reportLocation(uint256 id, int32 lat, int32 lng, bytes32 label)
        external
        whenNotPaused
        lotExists(id)
    {
        Lot storage lot = _lots[id];
        if (lot.owner != msg.sender && lot.pendingOwner != msg.sender) revert NotLotOwner(id, msg.sender);
        _requireActive(id, lot);
        if (lat < -90_000_000 || lat > 90_000_000 || lng < -180_000_000 || lng > 180_000_000) {
            revert InvalidCoordinates(lat, lng);
        }
        _locations[id].push(LocationRecord(msg.sender, lat, lng, uint64(block.timestamp), label));
        emit LocationReported(id, msg.sender, lat, lng, label);
    }

    // Transformación
    // ========================================================================

    function split(uint256 id, uint256[] calldata quantities)
        external
        whenNotPaused
        lotExists(id)
        onlyLotOwner(id)
        returns (uint256[] memory childIds)
    {
        uint256 n = quantities.length;
        if (n < 2 || n > MAX_SPLIT) revert InvalidItemCount(n);
        Lot storage parent = _lots[id];
        _requireActive(id, parent);
        if (parent.pendingOwner != address(0)) revert TransferPending(id);

        uint256 total;
        for (uint256 i; i < n; ++i) {
            if (quantities[i] == 0) revert InvalidQuantity();
            total += quantities[i];
        }
        if (total > parent.quantity) revert InvalidQuantity();

        parent.quantity -= total;
        childIds = new uint256[](n);
        bytes32 materialType = parent.materialType;
        bytes32 docHash = parent.docHash;
        for (uint256 i; i < n; ++i) {
            uint256 childId = _newLot(msg.sender, materialType, quantities[i], docHash, "");
            _lots[childId].parents.push(id);
            childIds[i] = childId;
        }
        if (parent.quantity == 0) {
            parent.status = Status.Consumed;
            _record(id, address(0), Status.Consumed, bytes32(0));
        }
        emit LotSplit(id, childIds, quantities);
    }

    function merge(
        uint256[] calldata ids,
        bytes32 materialType,
        uint256 quantity,
        bytes32 docHash,
        string calldata uri
    ) external whenNotPaused returns (uint256 newId) {
        uint256 n = ids.length;
        if (n < 2 || n > MAX_MERGE) revert InvalidItemCount(n);
        if (quantity == 0) revert InvalidQuantity();

        for (uint256 i; i < n; ++i) {
            uint256 id = ids[i];
            if (id == 0 || id >= nextId) revert LotNotFound(id);
            for (uint256 j; j < i; ++j) {
                if (ids[j] == id) revert DuplicateLot(id);
            }
            Lot storage lot = _lots[id];
            if (lot.owner != msg.sender) revert NotLotOwner(id, msg.sender);
            _requireActive(id, lot);
            if (lot.pendingOwner != address(0)) revert TransferPending(id);
        }

        newId = _newLot(msg.sender, materialType, quantity, docHash, uri);
        Lot storage merged = _lots[newId];
        for (uint256 i; i < n; ++i) {
            Lot storage lot = _lots[ids[i]];
            lot.status = Status.Consumed;
            _record(ids[i], address(0), Status.Consumed, bytes32(newId));
            merged.parents.push(ids[i]);
        }
        emit LotsMerged(newId, ids);
    }

    // Certificaciones
    // ========================================================================

    function certify(uint256 id, bytes32 docHash, uint64 validUntil)
        external
        onlyRole(CERTIFIER_ROLE)
        whenNotPaused
        lotExists(id)
    {
        if (validUntil <= block.timestamp) revert InvalidValidity();
        _certifications[id].push(
            Certification(msg.sender, docHash, uint64(block.timestamp), validUntil, false)
        );
        emit Certified(id, _certifications[id].length - 1, msg.sender, docHash, validUntil);
    }

    function revokeCertification(uint256 id, uint256 index) external whenNotPaused lotExists(id) {
        if (index >= _certifications[id].length) revert CertificationNotFound(id, index);
        Certification storage c = _certifications[id][index];
        if (c.certifier != msg.sender && !hasRole(DEFAULT_ADMIN_ROLE, msg.sender)) revert NotCertifier(msg.sender);
        if (c.revoked) revert AlreadyRevoked(id, index);
        c.revoked = true;
        emit CertificationRevoked(id, index, msg.sender);
    }

    // Pausa de emergencia
    // ========================================================================

    function pause() external onlyRole(PAUSER_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(PAUSER_ROLE) {
        _unpause();
    }

    // Lectura
    // ========================================================================

    function isActor(address account) public view returns (bool) {
        return hasRole(PRODUCER_ROLE, account) || hasRole(HANDLER_ROLE, account) || hasRole(RECYCLER_ROLE, account);
    }

    function getLot(uint256 id) external view lotExists(id) returns (Lot memory) {
        return _lots[id];
    }

    function historyLength(uint256 id) external view lotExists(id) returns (uint256) {
        return _history[id].length;
    }

    function getHistory(uint256 id, uint256 offset, uint256 limit)
        external
        view
        lotExists(id)
        returns (CustodyRecord[] memory page)
    {
        if (limit > MAX_PAGE) revert PageTooLarge(limit);
        CustodyRecord[] storage h = _history[id];
        if (offset >= h.length) return new CustodyRecord[](0);
        uint256 end = offset + limit > h.length ? h.length : offset + limit;
        page = new CustodyRecord[](end - offset);
        for (uint256 i = offset; i < end; ++i) {
            page[i - offset] = h[i];
        }
    }

    function locationCount(uint256 id) external view lotExists(id) returns (uint256) {
        return _locations[id].length;
    }

    function getLocations(uint256 id, uint256 offset, uint256 limit)
        external
        view
        lotExists(id)
        returns (LocationRecord[] memory page)
    {
        if (limit > MAX_PAGE) revert PageTooLarge(limit);
        LocationRecord[] storage l = _locations[id];
        if (offset >= l.length) return new LocationRecord[](0);
        uint256 end = offset + limit > l.length ? l.length : offset + limit;
        page = new LocationRecord[](end - offset);
        for (uint256 i = offset; i < end; ++i) {
            page[i - offset] = l[i];
        }
    }

    function getCertifications(uint256 id) external view lotExists(id) returns (Certification[] memory) {
        return _certifications[id];
    }

    function isCertified(uint256 id) external view lotExists(id) returns (bool) {
        Certification[] storage cs = _certifications[id];
        for (uint256 i; i < cs.length; ++i) {
            if (!cs[i].revoked && cs[i].validUntil > block.timestamp) return true;
        }
        return false;
    }

    // Internos
    // ========================================================================

    function _newLot(
        address owner,
        bytes32 materialType,
        uint256 quantity,
        bytes32 docHash,
        string memory uri
    ) private returns (uint256 id) {
        id = nextId++;
        Lot storage lot = _lots[id];
        lot.owner = owner;
        lot.createdAt = uint64(block.timestamp);
        lot.status = Status.Created;
        lot.quantity = quantity;
        lot.materialType = materialType;
        lot.docHash = docHash;
        lot.uri = uri;
        _record(id, address(0), Status.Created, docHash);
    }

    function _record(uint256 id, address counterparty, Status status, bytes32 dataHash) private {
        _history[id].push(CustodyRecord(msg.sender, counterparty, status, uint64(block.timestamp), dataHash));
    }

    function _requireActive(uint256 id, Lot storage lot) private view {
        if (lot.status == Status.Recycled || lot.status == Status.Consumed) revert LotInactive(id);
    }
}
