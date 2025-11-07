// const InsuranceContract = artifacts.require("InsuranceContract");
// const AccessControlContract = artifacts.require("AccessControlContract");
// const PatientContract = artifacts.require("PatientContract");

// module.exports = function (deployer) {
//     deployer.deploy(AccessControlContract).then(() => {
//         return deployer.deploy(PatientContract, AccessControlContract.address);
//     }).then(() => {
//         return deployer.deploy(InsuranceContract, AccessControlContract.address, PatientContract.address);
//     });
// };