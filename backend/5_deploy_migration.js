// const LabContract = artifacts.require("LabContract");
// const AccessControlContract = artifacts.require("AccessControlContract");
// const PatientContract = artifacts.require("PatientContract");
// const DoctorContract = artifacts.require("DoctorContract");

// module.exports = function (deployer) {
//     deployer.deploy(AccessControlContract).then(() => {
//         return deployer.deploy(PatientContract, AccessControlContract.address);
//     }).then(() => {
//         return deployer.deploy(DoctorContract, AccessControlContract.address, PatientContract.address);
//     }).then(() => {
//         return deployer.deploy(LabContract, AccessControlContract.address, DoctorContract.address);
//     });
// };