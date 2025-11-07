// const PatientContract = artifacts.require("PatientContract");
// const AccessControlContract = artifacts.require("AccessControlContract");

// module.exports = function (deployer) {
//     deployer.deploy(AccessControlContract).then(() => {
//         return deployer.deploy(PatientContract, AccessControlContract.address);
//     });
// };


const PatientContract = artifacts.require("PatientContract");
const AccessControlContract = artifacts.require("AccessControlContract");
const DoctorContract = artifacts.require("DoctorContract");
const LabContract = artifacts.require("LabContract");
const InsuranceContract = artifacts.require("InsuranceContract");

module.exports = async function(deployer) {
  // Step 1: Deploy PatientContract with temporary zero address
  const temporaryAddress = "0x0000000000000000000000000000000000000000";
  await deployer.deploy(PatientContract, temporaryAddress);
  const patientInstance = await PatientContract.deployed();
  console.log("✅ PatientContract deployed at:", patientInstance.address);

  // Step 2: Deploy AccessControlContract with PatientContract address
  await deployer.deploy(AccessControlContract, patientInstance.address);
  const accessControlInstance = await AccessControlContract.deployed();
  console.log("✅ AccessControlContract deployed at:", accessControlInstance.address);

  // Step 3: Update PatientContract with real AccessControl address
  console.log("🔄 Updating PatientContract with AccessControl address...");
  await patientInstance.setAccessControl(accessControlInstance.address);
  console.log("✅ AccessControl address updated in PatientContract");

  // Step 4: Deploy all role contracts with BOTH addresses
  console.log("🚀 Deploying role contracts...");
  
  // DoctorContract needs 2 parameters: accessControl + patientContract
  await deployer.deploy(
    DoctorContract, 
    accessControlInstance.address, 
    patientInstance.address
  );
  const doctorInstance = await DoctorContract.deployed();
  console.log("✅ DoctorContract deployed at:", doctorInstance.address);

  // Check if LabContract also needs 2 parameters
  try {
    await deployer.deploy(LabContract, accessControlInstance.address);
    const labInstance = await LabContract.deployed();
    console.log("✅ LabContract deployed at:", labInstance.address);
  } catch (error) {
    // If LabContract needs 2 parameters, deploy with both
    await deployer.deploy(
      LabContract, 
      accessControlInstance.address, 
      patientInstance.address
    );
    const labInstance = await LabContract.deployed();
    console.log("✅ LabContract deployed at:", labInstance.address);
  }

  // Check if InsuranceContract also needs 2 parameters
  try {
    await deployer.deploy(InsuranceContract, accessControlInstance.address);
    const insuranceInstance = await InsuranceContract.deployed();
    console.log("✅ InsuranceContract deployed at:", insuranceInstance.address);
  } catch (error) {
    // If InsuranceContract needs 2 parameters, deploy with both
    await deployer.deploy(
      InsuranceContract, 
      accessControlInstance.address, 
      patientInstance.address
    );
    const insuranceInstance = await InsuranceContract.deployed();
    console.log("✅ InsuranceContract deployed at:", insuranceInstance.address);
  }

  // Final summary
  console.log("\n🎉 ALL CONTRACTS DEPLOYED SUCCESSFULLY!");
  console.log("=========================================");
  console.log("📋 Contract Addresses:");
  console.log("   PatientContract:", patientInstance.address);
  console.log("   AccessControlContract:", accessControlInstance.address);
  console.log("   DoctorContract:", doctorInstance.address);
  
  const labInstance = await LabContract.deployed();
  console.log("   LabContract:", labInstance.address);
  
  const insuranceInstance = await InsuranceContract.deployed();
  console.log("   InsuranceContract:", insuranceInstance.address);
  console.log("=========================================\n");
};