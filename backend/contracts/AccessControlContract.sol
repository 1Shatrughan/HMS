// SPDX-License-Identifier: MIT
pragma solidity >=0.8.19;

// Import interface instead of concrete contract
import "./IPatientContract.sol";

contract AccessControlContract {
    IPatientContract private patientContract;
    
    struct PatientPermissions {
        mapping(address => bool) doctors;
        mapping(address => bool) labTechnicians;
        mapping(address => bool) insuranceProviders;
    }

    mapping(address => PatientPermissions) private patientPermissions;

    event DoctorAccessGranted(address indexed patient, address indexed doctor);
    event DoctorAccessRevoked(address indexed patient, address indexed doctor);
    event LabTechAccessGranted(address indexed patient, address indexed labTech);
    event LabTechAccessRevoked(address indexed patient, address indexed labTech);
    event InsuranceAccessGranted(address indexed patient, address indexed insurance);
    event InsuranceAccessRevoked(address indexed patient, address indexed insurance);

    constructor(address _patientContract) {
        patientContract = IPatientContract(_patientContract);
    }

    modifier onlyPatient(address patient) {
        require(patientContract.isRegistered(patient), "Not a registered patient");
        require(msg.sender == patient, "Only the patient can perform this action");
        _;
    }

    function grantDoctorAccess(address doctor) external onlyPatient(msg.sender) {
        patientPermissions[msg.sender].doctors[doctor] = true;
        emit DoctorAccessGranted(msg.sender, doctor);
    }

    function revokeDoctorAccess(address doctor) external onlyPatient(msg.sender) {
        require(patientPermissions[msg.sender].doctors[doctor], "Doctor doesn't have access");
        patientPermissions[msg.sender].doctors[doctor] = false;
        emit DoctorAccessRevoked(msg.sender, doctor);
    }

    function grantLabTechAccess(address labTech) external onlyPatient(msg.sender) {
        patientPermissions[msg.sender].labTechnicians[labTech] = true;
        emit LabTechAccessGranted(msg.sender, labTech);
    }

    function revokeLabTechAccess(address labTech) external onlyPatient(msg.sender) {
        require(patientPermissions[msg.sender].labTechnicians[labTech], "Lab technician doesn't have access");
        patientPermissions[msg.sender].labTechnicians[labTech] = false;
        emit LabTechAccessRevoked(msg.sender, labTech);
    }

    function grantInsuranceAccess(address insurance) external onlyPatient(msg.sender) {
        patientPermissions[msg.sender].insuranceProviders[insurance] = true;
        emit InsuranceAccessGranted(msg.sender, insurance);
    }

    function revokeInsuranceAccess(address insurance) external onlyPatient(msg.sender) {
        require(patientPermissions[msg.sender].insuranceProviders[insurance], "Insurance provider doesn't have access");
        patientPermissions[msg.sender].insuranceProviders[insurance] = false;
        emit InsuranceAccessRevoked(msg.sender, insurance);
    }

    function hasDoctorAccess(address patient, address doctor) external view returns (bool) {
        return patientPermissions[patient].doctors[doctor];
    }

    function hasLabTechAccess(address patient, address labTech) external view returns (bool) {
        return patientPermissions[patient].labTechnicians[labTech];
    }

    function hasInsuranceAccess(address patient, address insurance) external view returns (bool) {
        return patientPermissions[patient].insuranceProviders[insurance];
    }
}