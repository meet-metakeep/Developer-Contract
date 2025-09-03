// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title HelloWorld
/// @notice Stores and updates a message string on-chain
contract HelloWorld {
    /// @notice Current message
    string public message;

    /// @notice Initializes the contract with an initial message
    /// @param _message The initial message to store
    constructor(string memory _message) {
        message = _message;
    }

    /// @notice Updates the stored message
    /// @param _message The new message to store
    function setMessage(string memory _message) public {
        message = _message;
    }
}


