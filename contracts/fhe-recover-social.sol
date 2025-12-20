pragma solidity ^08.24;

import { FHE, euint32, externalEuint32 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract FHERecoverSocial is ZamaEthereumConfig {
    
    struct Guardian {
        address guardianAddress;        
        euint32 encryptedShare;        
        uint32 weight;                 
        bool isVerified;               
    }

    struct RecoveryProcess {
        string processId;              
        address walletOwner;           
        Guardian[] guardians;          
        uint256 requiredWeight;        
        bool isCompleted;              
        uint256 timestamp;             
    }
    
    mapping(string => RecoveryProcess) public recoveryProcesses;
    mapping(address => string[]) public userRecoveryProcesses;
    
    event GuardianAdded(string indexed processId, address indexed guardian);
    event RecoveryInitiated(string indexed processId, address indexed walletOwner);
    event RecoveryCompleted(string indexed processId);
    
    constructor() ZamaEthereumConfig() {
    }
    
    function initiateRecovery(
        string calldata processId,
        address walletOwner,
        uint256 requiredWeight
    ) external {
        require(recoveryProcesses[processId].timestamp == 0, "Recovery process already exists");
        
        recoveryProcesses[processId] = RecoveryProcess({
            processId: processId,
            walletOwner: walletOwner,
            guardians: new Guardian[](0),
            requiredWeight: requiredWeight,
            isCompleted: false,
            timestamp: block.timestamp
        });
        
        userRecoveryProcesses[walletOwner].push(processId);
        
        emit RecoveryInitiated(processId, walletOwner);
    }
    
    function addGuardian(
        string calldata processId,
        address guardianAddress,
        externalEuint32 encryptedShare,
        bytes calldata inputProof,
        uint32 weight
    ) external {
        require(recoveryProcesses[processId].timestamp > 0, "Recovery process does not exist");
        require(!recoveryProcesses[processId].isCompleted, "Recovery process already completed");
        
        require(FHE.isInitialized(FHE.fromExternal(encryptedShare, inputProof)), "Invalid encrypted share");
        
        Guardian memory newGuardian = Guardian({
            guardianAddress: guardianAddress,
            encryptedShare: FHE.fromExternal(encryptedShare, inputProof),
            weight: weight,
            isVerified: false
        });
        
        recoveryProcesses[processId].guardians.push(newGuardian);
        
        FHE.allowThis(newGuardian.encryptedShare);
        FHE.makePubliclyDecryptable(newGuardian.encryptedShare);
        
        emit GuardianAdded(processId, guardianAddress);
    }
    
    function verifyGuardianShare(
        string calldata processId,
        uint256 guardianIndex,
        bytes memory abiEncodedClearShare,
        bytes memory decryptionProof
    ) external {
        require(recoveryProcesses[processId].timestamp > 0, "Recovery process does not exist");
        require(!recoveryProcesses[processId].isCompleted, "Recovery process already completed");
        require(guardianIndex < recoveryProcesses[processId].guardians.length, "Invalid guardian index");
        require(!recoveryProcesses[processId].guardians[guardianIndex].isVerified, "Guardian share already verified");
        
        bytes32[] memory cts = new bytes32[](1);
        cts[0] = FHE.toBytes32(recoveryProcesses[processId].guardians[guardianIndex].encryptedShare);
        
        FHE.checkSignatures(cts, abiEncodedClearShare, decryptionProof);
        
        recoveryProcesses[processId].guardians[guardianIndex].isVerified = true;
        
        uint32 totalWeight = 0;
        for (uint256 i = 0; i < recoveryProcesses[processId].guardians.length; i++) {
            if (recoveryProcesses[processId].guardians[i].isVerified) {
                totalWeight += recoveryProcesses[processId].guardians[i].weight;
            }
        }
        
        if (totalWeight >= recoveryProcesses[processId].requiredWeight) {
            recoveryProcesses[processId].isCompleted = true;
            emit RecoveryCompleted(processId);
        }
    }
    
    function getRecoveryProcess(string calldata processId) external view returns (
        address walletOwner,
        uint256 requiredWeight,
        bool isCompleted,
        uint256 timestamp,
        uint256 guardianCount
    ) {
        require(recoveryProcesses[processId].timestamp > 0, "Recovery process does not exist");
        
        RecoveryProcess storage process = recoveryProcesses[processId];
        
        return (
            process.walletOwner,
            process.requiredWeight,
            process.isCompleted,
            process.timestamp,
            process.guardians.length
        );
    }
    
    function getGuardian(string calldata processId, uint256 guardianIndex) external view returns (
        address guardianAddress,
        uint32 weight,
        bool isVerified
    ) {
        require(recoveryProcesses[processId].timestamp > 0, "Recovery process does not exist");
        require(guardianIndex < recoveryProcesses[processId].guardians.length, "Invalid guardian index");
        
        Guardian storage guardian = recoveryProcesses[processId].guardians[guardianIndex];
        
        return (
            guardian.guardianAddress,
            guardian.weight,
            guardian.isVerified
        );
    }
    
    function getUserRecoveryProcesses(address user) external view returns (string[] memory) {
        return userRecoveryProcesses[user];
    }
    
    function isAvailable() public pure returns (bool) {
        return true;
    }
}