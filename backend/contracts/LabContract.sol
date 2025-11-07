// SPDX-License-Identifier: MIT
pragma solidity >=0.8.19;

import "./AccessControlContract.sol";
import "./DoctorContract.sol";

contract LabContract {
    // Reference to contracts
    AccessControlContract private accessControl;
    DoctorContract private doctorContract;

    // Struct to store lab technician information
    struct LabTechnician {
        string name;
        uint256 dob; // Date of birth (timestamp)
        string gender;
        string labAddress;
        uint256 uniqueId;
        bool isRegistered;
    }

    // Enhanced struct to store test results
    struct TestResult {
        uint256 timestamp;
        string testName;
        string resultHash; // IPFS hash of the test result
        address requestedBy; // Doctor who requested the test
        string notes;
    }

    // Mappings for lab data
    mapping(address => LabTechnician) public labTechnicians;
    mapping(uint256 => address) public uniqueIdToLabTech;
    
    // Mapping for test results: patientAddress => TestResult[]
    mapping(address => TestResult[]) public patientTestResults;

    // Events
    event LabTechnicianRegistered(address indexed labTechAddress, uint256 uniqueId);
    event ResultUploaded(
        address indexed patientAddress,
        address indexed labTechAddress,
        string testName,
        string resultHash
    );
    event TestPerformed(
        address indexed patientAddress,
        address indexed labTechAddress,
        string testName
    );

    // Constructor to set contract addresses
    constructor(address _accessControlAddress, address _doctorContractAddress) {
        accessControl = AccessControlContract(_accessControlAddress);
        doctorContract = DoctorContract(_doctorContractAddress);
    }

    // Register a new lab technician
    function registerLabTechnician(
        string memory name,
        uint256 dob,
        string memory gender,
        string memory labAddress,
        uint256 uniqueId
    ) external {
        require(!labTechnicians[msg.sender].isRegistered, "Lab technician already registered");
        require(uniqueIdToLabTech[uniqueId] == address(0), "Unique ID already in use");
        
        labTechnicians[msg.sender] = LabTechnician({
            name: name,
            dob: dob,
            gender: gender,
            labAddress: labAddress,
            uniqueId: uniqueId,
            isRegistered: true
        });
        
        uniqueIdToLabTech[uniqueId] = msg.sender;
        emit LabTechnicianRegistered(msg.sender, uniqueId);
    }

    // Perform and upload test result (requires patient permission)
    function uploadTestResult(
        address patientAddress,
        string memory testName,
        string memory resultHash,
        string memory notes
    ) external {
        require(labTechnicians[msg.sender].isRegistered, "Lab technician not registered");
        require(accessControl.hasLabTechAccess(patientAddress, msg.sender), "No access to patient records");
        
        // Mark test as performed
        emit TestPerformed(patientAddress, msg.sender, testName);
        
        // Store the test result
        patientTestResults[patientAddress].push(TestResult({
            timestamp: block.timestamp,
            testName: testName,
            resultHash: resultHash,
            requestedBy: address(0), // Will be set in the version with doctor integration
            notes: notes
        }));
        
        emit ResultUploaded(patientAddress, msg.sender, testName, resultHash);
    }

    // Get all test results for a patient
    function getPatientTestResults(address patientAddress) external view returns (TestResult[] memory) {
        require(
            accessControl.hasDoctorAccess(patientAddress, msg.sender) || 
            accessControl.hasLabTechAccess(patientAddress, msg.sender) ||
            patientAddress == msg.sender, // Patient can view their own results
            "Access denied"
        );
        return patientTestResults[patientAddress];
    }

    // Get lab technician information
    function getLabTechnicianInfo(address labTechAddress) external view returns (
        string memory name,
        string memory labAddress
    ) {
        require(labTechnicians[labTechAddress].isRegistered, "Lab technician not registered");
        LabTechnician storage tech = labTechnicians[labTechAddress];
        return (tech.name, tech.labAddress);
    }
}