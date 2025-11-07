const DoctorContract = artifacts.require("DoctorContract");
const AccessControlContract = artifacts.require("AccessControlContract");

contract("DoctorContract", (accounts) => {
    let doctorContract;
    let accessControl;

    before(async () => {
        accessControl = await AccessControlContract.deployed();
        doctorContract = await DoctorContract.deployed();
    });

    it("should suggest a lab test for a patient", async () => {
        const patientId = 1;
        const testName = "Blood Test";
        const stakeholder = accounts[1];

        await accessControl.grantAccess(patientId, stakeholder, { from: accounts[0] });
        await doctorContract.suggestTest(patientId, testName, stakeholder, { from: accounts[0] });

        const suggestions = await doctorContract.getTestSuggestions(patientId, stakeholder);
        assert.equal(suggestions.length, 1, "Test suggestion was not added");
        assert.equal(suggestions[0].testName, testName, "Incorrect test name");
    });
});