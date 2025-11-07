const AccessControlContract = artifacts.require("AccessControlContract");

contract("AccessControlContract", (accounts) => {
    let accessControl;

    before(async () => {
        accessControl = await AccessControlContract.deployed();
    });

    it("should grant access to a stakeholder", async () => {
        const patientId = 1;
        const stakeholder = accounts[1];

        await accessControl.grantAccess(patientId, stakeholder, { from: accounts[0] });
        const hasAccess = await accessControl.hasAccess(patientId, stakeholder);

        assert.equal(hasAccess, true, "Access was not granted");
    });

    it("should revoke access from a stakeholder", async () => {
        const patientId = 1;
        const stakeholder = accounts[1];

        await accessControl.revokeAccess(patientId, stakeholder, { from: accounts[0] });
        const hasAccess = await accessControl.hasAccess(patientId, stakeholder);

        assert.equal(hasAccess, false, "Access was not revoked");
    });
});