const LabContract = artifacts.require("LabContract");
const AccessControlContract = artifacts.require("AccessControlContract");

contract("LabContract", (accounts) => {
    let labContract;
    let accessControl;

    before(async () => {
        accessControl = await AccessControlContract.deployed();
        labContract = await LabContract.deployed();
    });

    it("should upload a test result for a patient", async () => {
        const patientId = 1;
        const testName = "Blood Test";
        const resultHash = "QmExampleResultHash";
        const stakeholder = accounts[1];

        await accessControl.grantAccess(patientId, stakeholder, { from: accounts[0] });
        await labContract.uploadResult(patientId, testName, resultHash, stakeholder, { from: accounts[0] });

        const results = await labContract.getTestResults(patientId, stakeholder);
        assert.equal(results.length, 1, "Test result was not uploaded");
        assert.equal(results[0].resultHash, resultHash, "Incorrect result hash");
    });
});