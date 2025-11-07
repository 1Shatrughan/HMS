// SPDX-License-Identifier: MIT
pragma solidity >=0.8.19;

import "./AccessControlContract.sol";
import "./PatientContract.sol";

contract DoctorContract {
    AccessControlContract private accessControl;
    PatientContract private patientContract;

    struct Doctor {
        string name;
        uint256 dob;
        string gender;
        string specialization;
        string practiceAddress;
        uint256 uniqueId;
        bool isRegistered;
    }

    struct MedicalSuggestion {
        uint256 timestamp;
        string testName;
        string prescription;
        string notes;
        string ipfsHash; // Added to link to medical records
    }

    // Mappings for doctor data
    mapping(address => Doctor) public doctors;
    mapping(uint256 => address) public uniqueIdToDoctor;
    
    // Mapping for patient records: patientAddress => MedicalSuggestion[]
    mapping(address => MedicalSuggestion[]) public patientRecords;

    // Events
    event DoctorRegistered(address indexed doctorAddress, uint256 uniqueId);
    event TestSuggested(address indexed patientAddress, address indexed doctorAddress, string testName);
    event PrescriptionGiven(address indexed patientAddress, address indexed doctorAddress, string prescription);
    event MedicalNotesAdded(address indexed patientAddress, address indexed doctorAddress, string notes);
    event PatientRecordAccessed(address indexed patientAddress, address indexed doctorAddress, string ipfsHash);

    constructor(address _accessControlAddress, address _patientContractAddress) {
        accessControl = AccessControlContract(_accessControlAddress);
        patientContract = PatientContract(_patientContractAddress);
    }

    // Register a new doctor
    function registerDoctor(
        string memory name,
        uint256 dob,
        string memory gender,
        string memory specialization,
        string memory practiceAddress,
        uint256 uniqueId
    ) external {
        require(!doctors[msg.sender].isRegistered, "Doctor already registered");
        require(uniqueIdToDoctor[uniqueId] == address(0), "Unique ID already in use");
        
        doctors[msg.sender] = Doctor({
            name: name,
            dob: dob,
            gender: gender,
            specialization: specialization,
            practiceAddress: practiceAddress,
            uniqueId: uniqueId,
            isRegistered: true
        });
        
        uniqueIdToDoctor[uniqueId] = msg.sender;
        emit DoctorRegistered(msg.sender, uniqueId);
    }

    // ========== PATIENT DATA ACCESS FUNCTIONS ========== //

    /**
     * @dev Get patient's medical records from IPFS
     * @param patientAddress The address of the patient
     * @param recordIndex Index of the record to access
     * @return ipfsHash The IPFS hash of the requested record
     */
    function getPatientMedicalRecord(
        address patientAddress, 
        uint256 recordIndex
    ) external returns (string memory ipfsHash) {
        require(doctors[msg.sender].isRegistered, "Doctor not registered");
        require(
            accessControl.hasDoctorAccess(patientAddress, msg.sender), 
            "No access to patient records"
        );

        // Get all patient records from PatientContract
        string[] memory records = patientContract.getMedicalRecords(patientAddress);
        require(recordIndex < records.length, "Invalid record index");

        ipfsHash = records[recordIndex];
        emit PatientRecordAccessed(patientAddress, msg.sender, ipfsHash);
        return ipfsHash;
    }

    /**
     * @dev Get basic patient information
     */
    function getPatientBasicInfo(address patientAddress) external view returns (
        string memory name,
        string memory gender,
        string memory physicalAddress
    ) {
        require(doctors[msg.sender].isRegistered, "Doctor not registered");
        require(
            accessControl.hasDoctorAccess(msg.sender, patientAddress), 
            "No access to patient info"
        );
        return patientContract.getPatientInfo(patientAddress);
    }

    // ========== MEDICAL FUNCTIONS ========== //

    function suggestTest(
        address patientAddress,
        string memory testName,
        string memory notes,
        string memory ipfsHash // Link to test order document
    ) external {
        require(doctors[msg.sender].isRegistered, "Doctor not registered");
        require(
            accessControl.hasDoctorAccess(patientAddress, msg.sender), 
            "No access to patient records"
        );
        
        patientRecords[patientAddress].push(MedicalSuggestion({
            timestamp: block.timestamp,
            testName: testName,
            prescription: "",
            notes: notes,
            ipfsHash: ipfsHash
        }));
        
        emit TestSuggested(patientAddress, msg.sender, testName);
    }

    function providePrescription(
        address patientAddress,
        string memory prescription,
        string memory notes,
        string memory ipfsHash // Link to prescription document
    ) external {
        require(doctors[msg.sender].isRegistered, "Doctor not registered");
        require(
            accessControl.hasDoctorAccess(patientAddress, msg.sender), 
            "No access to patient records"
        );
        
        patientRecords[patientAddress].push(MedicalSuggestion({
            timestamp: block.timestamp,
            testName: "",
            prescription: prescription,
            notes: notes,
            ipfsHash: ipfsHash
        }));
        
        emit PrescriptionGiven(patientAddress, msg.sender, prescription);
    }

    function addMedicalNotes(
        address patientAddress,
        string memory notes,
        string memory ipfsHash // Link to supporting documents
    ) external {
        require(doctors[msg.sender].isRegistered, "Doctor not registered");
        require(
           accessControl.hasDoctorAccess(patientAddress, msg.sender), 
            "No access to patient records"
        );
        
        patientRecords[patientAddress].push(MedicalSuggestion({
            timestamp: block.timestamp,
            testName: "",
            prescription: "",
            notes: notes,
            ipfsHash: ipfsHash
        }));
        
        emit MedicalNotesAdded(patientAddress, msg.sender, notes);
    }

    // ========== VIEW FUNCTIONS ========== //

    function getPatientRecords(address patientAddress) external view returns (MedicalSuggestion[] memory) {
        require(doctors[msg.sender].isRegistered, "Doctor not registered");
        require(
           accessControl.hasDoctorAccess(patientAddress, msg.sender), 
            "No access to patient records"
        );
        return patientRecords[patientAddress];
    }

    function getDoctorInfo(address doctorAddress) external view returns (
        string memory name,
        string memory specialization,
        string memory practiceAddress
    ) {
        require(doctors[doctorAddress].isRegistered, "Doctor not registered");
        Doctor storage doctor = doctors[doctorAddress];
        return (doctor.name, doctor.specialization, doctor.practiceAddress);
    }

    // Check if doctor has access to patient records
    function checkDoctorAccess(address patientAddress) external view returns (bool) {
        accessControl.hasDoctorAccess(patientAddress, msg.sender);
    }
}