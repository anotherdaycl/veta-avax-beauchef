// Generado desde deployment.json + ABI del contrato
window.DEPLOY = {
 "network": "fuji",
 "chainId": 43113,
 "address": "0xbf9f7834afa0644a9D7ba1af71bDA88C663c1803",
 "actors": {
  "0xF6AbCD228b48cFbaBB1573da51ed5bDe2A6E7E1f": "Codelco Chuquicamata",
  "0x3D8b69eEa627dDa977D20642270706b51FeB7e09": "Transportes Ruta 5",
  "0x2521aDaE0AB0c50ad461c6525adff3e537978612": "Fabricante Cables & Hormigón",
  "0xf41c79F0b84855c63A848206a9A6e6028f7B860d": "Constructora Beauchef"
 },
 "lots": {
  "cobre": 1,
  "cableObra": 2,
  "cableSur": 3,
  "hormigon": 6
 },
 "deployBlock": 61642203,
 "rpc": "https://api.avax-test.network/ext/bc/C/rpc",
 "explorer": "https://testnet.snowtrace.io",
 "abi": [
  {
   "inputs": [],
   "name": "AccessControlBadConfirmation",
   "type": "error"
  },
  {
   "inputs": [
    {
     "internalType": "address",
     "name": "account",
     "type": "address"
    },
    {
     "internalType": "bytes32",
     "name": "neededRole",
     "type": "bytes32"
    }
   ],
   "name": "AccessControlUnauthorizedAccount",
   "type": "error"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    },
    {
     "internalType": "uint256",
     "name": "index",
     "type": "uint256"
    }
   ],
   "name": "AlreadyRevoked",
   "type": "error"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    },
    {
     "internalType": "uint256",
     "name": "index",
     "type": "uint256"
    }
   ],
   "name": "CertificationNotFound",
   "type": "error"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    }
   ],
   "name": "DuplicateLot",
   "type": "error"
  },
  {
   "inputs": [],
   "name": "EnforcedPause",
   "type": "error"
  },
  {
   "inputs": [],
   "name": "ExpectedPause",
   "type": "error"
  },
  {
   "inputs": [
    {
     "internalType": "int32",
     "name": "lat",
     "type": "int32"
    },
    {
     "internalType": "int32",
     "name": "lng",
     "type": "int32"
    }
   ],
   "name": "InvalidCoordinates",
   "type": "error"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "count",
     "type": "uint256"
    }
   ],
   "name": "InvalidItemCount",
   "type": "error"
  },
  {
   "inputs": [],
   "name": "InvalidQuantity",
   "type": "error"
  },
  {
   "inputs": [
    {
     "internalType": "address",
     "name": "to",
     "type": "address"
    }
   ],
   "name": "InvalidRecipient",
   "type": "error"
  },
  {
   "inputs": [
    {
     "internalType": "enum VetaPassport.Status",
     "name": "status",
     "type": "uint8"
    }
   ],
   "name": "InvalidStatus",
   "type": "error"
  },
  {
   "inputs": [],
   "name": "InvalidValidity",
   "type": "error"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    }
   ],
   "name": "LotInactive",
   "type": "error"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    }
   ],
   "name": "LotNotFound",
   "type": "error"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    }
   ],
   "name": "NoPendingTransfer",
   "type": "error"
  },
  {
   "inputs": [
    {
     "internalType": "address",
     "name": "caller",
     "type": "address"
    }
   ],
   "name": "NotCertifier",
   "type": "error"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    }
   ],
   "name": "NotDecommissioned",
   "type": "error"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    },
    {
     "internalType": "address",
     "name": "caller",
     "type": "address"
    }
   ],
   "name": "NotLotOwner",
   "type": "error"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    },
    {
     "internalType": "address",
     "name": "caller",
     "type": "address"
    }
   ],
   "name": "NotPendingOwner",
   "type": "error"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "limit",
     "type": "uint256"
    }
   ],
   "name": "PageTooLarge",
   "type": "error"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    }
   ],
   "name": "TransferPending",
   "type": "error"
  },
  {
   "anonymous": false,
   "inputs": [
    {
     "indexed": true,
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    },
    {
     "indexed": true,
     "internalType": "uint256",
     "name": "index",
     "type": "uint256"
    },
    {
     "indexed": true,
     "internalType": "address",
     "name": "certifier",
     "type": "address"
    },
    {
     "indexed": false,
     "internalType": "bytes32",
     "name": "docHash",
     "type": "bytes32"
    },
    {
     "indexed": false,
     "internalType": "uint64",
     "name": "validUntil",
     "type": "uint64"
    }
   ],
   "name": "Certified",
   "type": "event"
  },
  {
   "anonymous": false,
   "inputs": [
    {
     "indexed": true,
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    },
    {
     "indexed": true,
     "internalType": "address",
     "name": "producer",
     "type": "address"
    },
    {
     "indexed": false,
     "internalType": "bytes32",
     "name": "materialType",
     "type": "bytes32"
    },
    {
     "indexed": false,
     "internalType": "uint256",
     "name": "quantity",
     "type": "uint256"
    },
    {
     "indexed": false,
     "internalType": "bytes32",
     "name": "docHash",
     "type": "bytes32"
    },
    {
     "indexed": false,
     "internalType": "string",
     "name": "uri",
     "type": "string"
    }
   ],
   "name": "LotRegistered",
   "type": "event"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    }
   ],
   "name": "acceptTransfer",
   "outputs": [],
   "stateMutability": "nonpayable",
   "type": "function"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    }
   ],
   "name": "cancelTransfer",
   "outputs": [],
   "stateMutability": "nonpayable",
   "type": "function"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    },
    {
     "internalType": "bytes32",
     "name": "docHash",
     "type": "bytes32"
    },
    {
     "internalType": "uint64",
     "name": "validUntil",
     "type": "uint64"
    }
   ],
   "name": "certify",
   "outputs": [],
   "stateMutability": "nonpayable",
   "type": "function"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    }
   ],
   "name": "getCertifications",
   "outputs": [
    {
     "components": [
      {
       "internalType": "address",
       "name": "certifier",
       "type": "address"
      },
      {
       "internalType": "bytes32",
       "name": "docHash",
       "type": "bytes32"
      },
      {
       "internalType": "uint64",
       "name": "issuedAt",
       "type": "uint64"
      },
      {
       "internalType": "uint64",
       "name": "validUntil",
       "type": "uint64"
      },
      {
       "internalType": "bool",
       "name": "revoked",
       "type": "bool"
      }
     ],
     "internalType": "struct VetaPassport.Certification[]",
     "name": "",
     "type": "tuple[]"
    }
   ],
   "stateMutability": "view",
   "type": "function"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    },
    {
     "internalType": "uint256",
     "name": "offset",
     "type": "uint256"
    },
    {
     "internalType": "uint256",
     "name": "limit",
     "type": "uint256"
    }
   ],
   "name": "getHistory",
   "outputs": [
    {
     "components": [
      {
       "internalType": "address",
       "name": "actor",
       "type": "address"
      },
      {
       "internalType": "address",
       "name": "counterparty",
       "type": "address"
      },
      {
       "internalType": "enum VetaPassport.Status",
       "name": "status",
       "type": "uint8"
      },
      {
       "internalType": "uint64",
       "name": "timestamp",
       "type": "uint64"
      },
      {
       "internalType": "bytes32",
       "name": "dataHash",
       "type": "bytes32"
      }
     ],
     "internalType": "struct VetaPassport.CustodyRecord[]",
     "name": "page",
     "type": "tuple[]"
    }
   ],
   "stateMutability": "view",
   "type": "function"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    },
    {
     "internalType": "uint256",
     "name": "offset",
     "type": "uint256"
    },
    {
     "internalType": "uint256",
     "name": "limit",
     "type": "uint256"
    }
   ],
   "name": "getLocations",
   "outputs": [
    {
     "components": [
      {
       "internalType": "address",
       "name": "actor",
       "type": "address"
      },
      {
       "internalType": "int32",
       "name": "lat",
       "type": "int32"
      },
      {
       "internalType": "int32",
       "name": "lng",
       "type": "int32"
      },
      {
       "internalType": "uint64",
       "name": "timestamp",
       "type": "uint64"
      },
      {
       "internalType": "bytes32",
       "name": "label",
       "type": "bytes32"
      }
     ],
     "internalType": "struct VetaPassport.LocationRecord[]",
     "name": "page",
     "type": "tuple[]"
    }
   ],
   "stateMutability": "view",
   "type": "function"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    }
   ],
   "name": "getLot",
   "outputs": [
    {
     "components": [
      {
       "internalType": "address",
       "name": "owner",
       "type": "address"
      },
      {
       "internalType": "address",
       "name": "pendingOwner",
       "type": "address"
      },
      {
       "internalType": "uint64",
       "name": "createdAt",
       "type": "uint64"
      },
      {
       "internalType": "enum VetaPassport.Status",
       "name": "status",
       "type": "uint8"
      },
      {
       "internalType": "enum VetaPassport.Status",
       "name": "statusBeforeTransfer",
       "type": "uint8"
      },
      {
       "internalType": "uint256",
       "name": "quantity",
       "type": "uint256"
      },
      {
       "internalType": "bytes32",
       "name": "materialType",
       "type": "bytes32"
      },
      {
       "internalType": "bytes32",
       "name": "docHash",
       "type": "bytes32"
      },
      {
       "internalType": "string",
       "name": "uri",
       "type": "string"
      },
      {
       "internalType": "uint256[]",
       "name": "parents",
       "type": "uint256[]"
      }
     ],
     "internalType": "struct VetaPassport.Lot",
     "name": "",
     "type": "tuple"
    }
   ],
   "stateMutability": "view",
   "type": "function"
  },
  {
   "inputs": [
    {
     "internalType": "bytes32",
     "name": "role",
     "type": "bytes32"
    },
    {
     "internalType": "address",
     "name": "account",
     "type": "address"
    }
   ],
   "name": "hasRole",
   "outputs": [
    {
     "internalType": "bool",
     "name": "",
     "type": "bool"
    }
   ],
   "stateMutability": "view",
   "type": "function"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    }
   ],
   "name": "historyLength",
   "outputs": [
    {
     "internalType": "uint256",
     "name": "",
     "type": "uint256"
    }
   ],
   "stateMutability": "view",
   "type": "function"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    },
    {
     "internalType": "address",
     "name": "to",
     "type": "address"
    }
   ],
   "name": "initiateTransfer",
   "outputs": [],
   "stateMutability": "nonpayable",
   "type": "function"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    }
   ],
   "name": "isCertified",
   "outputs": [
    {
     "internalType": "bool",
     "name": "",
     "type": "bool"
    }
   ],
   "stateMutability": "view",
   "type": "function"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    }
   ],
   "name": "locationCount",
   "outputs": [
    {
     "internalType": "uint256",
     "name": "",
     "type": "uint256"
    }
   ],
   "stateMutability": "view",
   "type": "function"
  },
  {
   "inputs": [],
   "name": "nextId",
   "outputs": [
    {
     "internalType": "uint256",
     "name": "",
     "type": "uint256"
    }
   ],
   "stateMutability": "view",
   "type": "function"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    },
    {
     "internalType": "bytes32",
     "name": "dataHash",
     "type": "bytes32"
    }
   ],
   "name": "recycle",
   "outputs": [],
   "stateMutability": "nonpayable",
   "type": "function"
  },
  {
   "inputs": [
    {
     "internalType": "bytes32",
     "name": "materialType",
     "type": "bytes32"
    },
    {
     "internalType": "uint256",
     "name": "quantity",
     "type": "uint256"
    },
    {
     "internalType": "bytes32",
     "name": "docHash",
     "type": "bytes32"
    },
    {
     "internalType": "string",
     "name": "uri",
     "type": "string"
    }
   ],
   "name": "registerLot",
   "outputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    }
   ],
   "stateMutability": "nonpayable",
   "type": "function"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    },
    {
     "internalType": "int32",
     "name": "lat",
     "type": "int32"
    },
    {
     "internalType": "int32",
     "name": "lng",
     "type": "int32"
    },
    {
     "internalType": "bytes32",
     "name": "label",
     "type": "bytes32"
    }
   ],
   "name": "reportLocation",
   "outputs": [],
   "stateMutability": "nonpayable",
   "type": "function"
  },
  {
   "inputs": [
    {
     "internalType": "uint256",
     "name": "id",
     "type": "uint256"
    },
    {
     "internalType": "enum VetaPassport.Status",
     "name": "status",
     "type": "uint8"
    },
    {
     "internalType": "bytes32",
     "name": "dataHash",
     "type": "bytes32"
    }
   ],
   "name": "updateStatus",
   "outputs": [],
   "stateMutability": "nonpayable",
   "type": "function"
  }
 ]
};
