// SPDX-License-Identifier: MIT
pragma solidity >=0.8.19;

import "./AccessControlContract.sol";

contract PatientContract {
    // Reference to the AccessControlContract
    AccessControlContract private accessControl;

    // Struct to store patient data
    struct Patient {
        string name;
        uint256 dob; // Date of birth (timestamp)
        string gender;
        string physicalAddress;
        uint256 uniqueId;
        string[] ipfsHashes; // IPFS hashes of medical records
        address[] doctors; // List of treating doctors
        address[] insuranceProviders; // List of insurance providers
        bool isRegistered;
    }

    // Mapping to store patient data: patientAddress => Patient
    mapping(address => Patient) public patients;
    
    // Mapping from unique ID to patient address
    mapping(uint256 => address) public uniqueIdToPatient;


    // Events
    event PatientRegistered(address indexed patientAddress, uint256 uniqueId);
    event RecordAdded(address indexed patientAddress, string ipfsHash);
    event DoctorContacted(address indexed patientAddress, address indexed doctor);
    event InsuranceContacted(address indexed patientAddress, address indexed insuranceProvider);
    event InsuranceClaimFiled(address indexed patientAddress, address indexed insuranceProvider, string claimDetails);

    // Constructor to set the AccessControlContract address
    constructor(address _accessControlAddress) {
        accessControl = AccessControlContract(_accessControlAddress);
    }
    modifier accessControlSet() {
        require(address(accessControl) != address(0), "AccessControl not set yet");
        _;
    }

    function setAccessControl(address _accessControlAddress) external {
        require(_accessControlAddress != address(0), "Invalid address");
        require(address(accessControl) == address(0), "AccessControl already set");
        accessControl = AccessControlContract(_accessControlAddress);
    }

    // Register a new patient
    function registerPatient(
        string memory name,
        uint256 dob,
        string memory gender,
        string memory physicalAddress,
        uint256 uniqueId
    ) external {
        require(!patients[msg.sender].isRegistered, "Patient already registered");
        require(uniqueIdToPatient[uniqueId] == address(0), "Unique ID already in use");
        
        patients[msg.sender] = Patient({
            name: name,
            dob: dob,
            gender: gender,
            physicalAddress: physicalAddress,
            uniqueId: uniqueId,
            ipfsHashes: new string[](0),
            doctors: new address[](0),
            insuranceProviders: new address[](0),
            isRegistered: true
        });
        
        uniqueIdToPatient[uniqueId] = msg.sender;
        emit PatientRegistered(msg.sender, uniqueId);
    }

    // Add a new medical record (IPFS hash)
    function addMedicalRecord(string memory ipfsHash) external {
        require(patients[msg.sender].isRegistered, "Patient not registered");
        patients[msg.sender].ipfsHashes.push(ipfsHash);
        emit RecordAdded(msg.sender, ipfsHash);
    }

    function getMedicalRecords(address patientAddress) external view accessControlSet returns (string[] memory) {
        require(
            msg.sender == patientAddress || 
            accessControl.hasDoctorAccess(patientAddress,msg.sender ) || 
            accessControl.hasLabTechAccess(patientAddress, msg.sender) ||
            accessControl.hasInsuranceAccess(patientAddress, msg.sender),
            "Access denied"
        );
        return patients[patientAddress].ipfsHashes;
    }
    // Contact a doctor for treatment

    function contactDoctor(address doctor) external {
        require(patients[msg.sender].isRegistered, "Patient not registered");
        patients[msg.sender].doctors.push(doctor);
        accessControl.grantDoctorAccess(doctor);
        emit DoctorContacted(msg.sender, doctor);
    }

    // Contact an insurance provider
    function contactInsuranceProvider(address insuranceProvider) external {
        require(patients[msg.sender].isRegistered, "Patient not registered");
        patients[msg.sender].insuranceProviders.push(insuranceProvider);
        accessControl.grantInsuranceAccess(insuranceProvider);
        emit InsuranceContacted(msg.sender, insuranceProvider);
    }

    // File an insurance claim
    function fileInsuranceClaim(address insuranceProvider, string memory claimDetails) external {
        require(patients[msg.sender].isRegistered, "Patient not registered");
        require(accessControl.hasInsuranceAccess(msg.sender, insuranceProvider), "Insurance provider not authorized");
        emit InsuranceClaimFiled(msg.sender, insuranceProvider, claimDetails);
    }

    // Get patient basic info (viewable by authorized stakeholders)
    function getPatientInfo(address stakeholder) external view returns (
        string memory name,
        string memory gender,
        string memory physicalAddress
    ) {
        require(accessControl.hasDoctorAccess(msg.sender, stakeholder) || 
               accessControl.hasLabTechAccess(msg.sender, stakeholder) ||
               accessControl.hasInsuranceAccess(msg.sender, stakeholder),
               "Access denied");
        Patient storage patient = patients[msg.sender];
        return (patient.name, patient.gender, patient.physicalAddress);
    }

    // Get list of treating doctors
    function getTreatingDoctors() external view returns (address[] memory) {
        require(patients[msg.sender].isRegistered, "Patient not registered");
        return patients[msg.sender].doctors;
    }

    // Get list of insurance providers
    function getInsuranceProviders() external view returns (address[] memory) {
        require(patients[msg.sender].isRegistered, "Patient not registered");
        return patients[msg.sender].insuranceProviders;
    }

}
