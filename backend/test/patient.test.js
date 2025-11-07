const PatientContract = artifacts.require("PatientContract");
const AccessControlContract = artifacts.require("AccessControlContract");

contract("PatientContract", (accounts) => {
    let patientContract;
    let accessControl;

    before(async () => {
        accessControl = await AccessControlContract.deployed();
        patientContract = await PatientContract.deployed();
    });

    it("should add a medical record for a patient", async () => {
        const patientId = 1;
        const name = "John Doe";
        const ipfsHash = "QmExampleHash";

        await patientContract.addRecord(patientId, name, ipfsHash, { from: accounts[0] });
        const records = await patientContract.getRecords(patientId, accounts[0]);

        assert.equal(records.length, 1, "Record was not added");
        assert.equal(records[0], ipfsHash, "Incorrect IPFS hash");
    });

    it("should deny access to unauthorized stakeholders", async () => {
        const patientId = 1;
        const unauthorizedStakeholder = accounts[2];

        try {
            await patientContract.getRecords(patientId, unauthorizedStakeholder);
            assert.fail("Access should have been denied");
        } catch (error) {
            assert.include(error.message, "Access denied", "Error message mismatch");
        }
    });
});