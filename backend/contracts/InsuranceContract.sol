// SPDX-License-Identifier: MIT
pragma solidity >=0.8.19;

import "./AccessControlContract.sol";
import "./PatientContract.sol";

contract InsuranceContract {
    // References to other contracts
    AccessControlContract private accessControl;
    PatientContract private patientContract;

    // Struct to store insurance provider information
    struct InsuranceProvider {
        string name;
        uint256 dob; // Date of birth (timestamp)
        string gender;
        string companyName;
        string companyAddress;
        string licenseNumber;
        uint256 uniqueId;
        bool isRegistered;
    }

    // Struct to store insurance claims
    struct InsuranceClaim {
        uint256 claimId;
        uint256 timestamp;
        address patientAddress;
        string medicalCondition;
        string treatmentDetails;
        uint256 amountClaimed;
        bool isApproved;
        string notes;
    }

    // Mappings for insurance data
    mapping(address => InsuranceProvider) public insuranceProviders;
    mapping(uint256 => address) public uniqueIdToProvider;
    
    // Mapping for claims: claimId => InsuranceClaim
    mapping(uint256 => InsuranceClaim) public claims;
    mapping(address => uint256[]) public patientClaims;
    
    // Claim counter
    uint256 public claimCounter;

    // Events
    event InsuranceProviderRegistered(address indexed providerAddress, uint256 uniqueId);
    event ClaimFiled(
        uint256 indexed claimId,
        address indexed patientAddress,
        address indexed providerAddress,
        string medicalCondition,
        uint256 amountClaimed
    );
    event ClaimApproved(uint256 indexed claimId, address indexed providerAddress);
    event ClaimRejected(uint256 indexed claimId, address indexed providerAddress, string reason);

    // Constructor to set contract addresses
    constructor(address _accessControlAddress, address _patientContractAddress) {
        accessControl = AccessControlContract(_accessControlAddress);
        patientContract = PatientContract(_patientContractAddress);
        claimCounter = 1;
    }

    // Register a new insurance provider
    function registerInsuranceProvider(
        string memory name,
        uint256 dob,
        string memory gender,
        string memory companyName,
        string memory companyAddress,
        string memory licenseNumber,
        uint256 uniqueId
    ) external {
        require(!insuranceProviders[msg.sender].isRegistered, "Insurance provider already registered");
        require(uniqueIdToProvider[uniqueId] == address(0), "Unique ID already in use");
        
        insuranceProviders[msg.sender] = InsuranceProvider({
            name: name,
            dob: dob,
            gender: gender,
            companyName: companyName,
            companyAddress: companyAddress,
            licenseNumber: licenseNumber,
            uniqueId: uniqueId,
            isRegistered: true
        });
        
        uniqueIdToProvider[uniqueId] = msg.sender;
        emit InsuranceProviderRegistered(msg.sender, uniqueId);
    }

    // File an insurance claim for a patient
    function fileClaim(
        address patientAddress,
        string memory medicalCondition,
        string memory treatmentDetails,
        uint256 amountClaimed,
        string memory notes
    ) external {
        require(insuranceProviders[msg.sender].isRegistered, "Insurance provider not registered");
        require(accessControl.hasInsuranceAccess(patientAddress, msg.sender), "No access to patient records");
        
        uint256 claimId = claimCounter++;
        claims[claimId] = InsuranceClaim({
            claimId: claimId,
            timestamp: block.timestamp,
            patientAddress: patientAddress,
            medicalCondition: medicalCondition,
            treatmentDetails: treatmentDetails,
            amountClaimed: amountClaimed,
            isApproved: false,
            notes: notes
        });
        
        patientClaims[patientAddress].push(claimId);
        emit ClaimFiled(claimId, patientAddress, msg.sender, medicalCondition, amountClaimed);
    }

    // Approve an insurance claim
    function approveClaim(uint256 claimId) external {
        require(insuranceProviders[msg.sender].isRegistered, "Insurance provider not registered");
        require(claims[claimId].patientAddress != address(0), "Claim does not exist");
        require(!claims[claimId].isApproved, "Claim already approved");
        
        // Verify the insurance provider has access to this patient's data
        require(
            accessControl.hasInsuranceAccess(claims[claimId].patientAddress, msg.sender),
            "No access to patient records"
        );
        
        claims[claimId].isApproved = true;
        emit ClaimApproved(claimId, msg.sender);
    }

    // Reject an insurance claim
    function rejectClaim(uint256 claimId, string memory reason) external {
        require(insuranceProviders[msg.sender].isRegistered, "Insurance provider not registered");
        require(claims[claimId].patientAddress != address(0), "Claim does not exist");
        require(!claims[claimId].isApproved, "Claim already approved");
        
        // Verify the insurance provider has access to this patient's data
        require(
            accessControl.hasInsuranceAccess(claims[claimId].patientAddress, msg.sender),
            "No access to patient records"
        );
        
        claims[claimId].notes = string(abi.encodePacked(claims[claimId].notes, " | Rejected: ", reason));
        emit ClaimRejected(claimId, msg.sender, reason);
    }

    // Get patient's medical records for claims processing
    function getPatientMedicalRecords(address patientAddress) external view returns (string[] memory) {
        require(insuranceProviders[msg.sender].isRegistered, "Insurance provider not registered");
        require(accessControl.hasInsuranceAccess(patientAddress, msg.sender), "No access to patient records");
        return patientContract.getMedicalRecords(msg.sender);
    }

    // Get all claims for a patient
    function getPatientClaims(address patientAddress) external view returns (InsuranceClaim[] memory) {
        require(
            insuranceProviders[msg.sender].isRegistered || 
            patientAddress == msg.sender, // Patients can view their own claims
            "Not authorized"
        );
        
        uint256[] memory claimIds = patientClaims[patientAddress];
        InsuranceClaim[] memory result = new InsuranceClaim[](claimIds.length);
        
        for (uint256 i = 0; i < claimIds.length; i++) {
            result[i] = claims[claimIds[i]];
        }
        
        return result;
    }

    // Get insurance provider information
    function getProviderInfo(address providerAddress) external view returns (
        string memory companyName,
        string memory companyAddress,
        string memory licenseNumber
    ) {
        require(insuranceProviders[providerAddress].isRegistered, "Insurance provider not registered");
        InsuranceProvider storage provider = insuranceProviders[providerAddress];
        return (provider.companyName, provider.companyAddress, provider.licenseNumber);
    }
}