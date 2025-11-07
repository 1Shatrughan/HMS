// SPDX-License-Identifier: MIT
pragma solidity >=0.8.19;

interface IPatientContract {
    function isRegistered(address patient) external view returns (bool);
}