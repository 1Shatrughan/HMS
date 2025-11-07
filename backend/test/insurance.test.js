const InsuranceContract = artifacts.require("InsuranceContract");
const AccessControlContract = artifacts.require("AccessControlContract");
const PatientContract = artifacts.require("PatientContract");

contract("InsuranceContract", (accounts) => {
    let insuranceContract;
    let accessControl;
    let patientContract;

    before(async () => {
        accessControl = await AccessControlContract.deployed();
        patientContract = await PatientContract.deployed();
        insuranceContract = await InsuranceContract.deployed();
    });

    it("should process an insurance claim for a patient", async () => {
        const patientId = 1;
        const stakeholder = accounts[3];

        await accessControl.grantAccess(patientId, stakeholder, { from: accounts[0] });
        await insuranceContract.processClaim(patientId, stakeholder, { from: accounts[0] });

        // Check if the event was emitted (optional)
        const events = await insuranceContract.getPastEvents("ClaimProcessed", { fromBlock: 0, toBlock: "latest" });
        assert.equal(events.length, 1, "Claim was not processed");
    });
});