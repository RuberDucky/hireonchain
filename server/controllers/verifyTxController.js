const { Connection, PublicKey, clusterApiUrl } = require('@solana/web3.js');

const SIGNATURE_REGEX = /^[1-9A-HJ-NP-Za-km-z]{64,128}$/;

const verifyTx = async (req, res) => {
  try {
    const { signature, expectedWalletAddress } = req.body || {};
    const walletToCheck = expectedWalletAddress || process.env.EXPECTED_WALLET_ADDRESS;

    if (!signature || typeof signature !== 'string' || !SIGNATURE_REGEX.test(signature)) {
      return res.status(400).json({
        success: false,
        message: 'A valid Solana transaction signature is required',
      });
    }

    if (!walletToCheck || typeof walletToCheck !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'expectedWalletAddress is required (request body or EXPECTED_WALLET_ADDRESS env)',
      });
    }

    let expectedWallet;
    try {
      expectedWallet = new PublicKey(walletToCheck);
    } catch {
      return res.status(400).json({
        success: false,
        message: 'expectedWalletAddress is not a valid Solana public key',
      });
    }

    // This endpoint intentionally targets devnet for assessment verification.
    const connection = new Connection(clusterApiUrl('devnet'), 'confirmed');
    const tx = await connection.getParsedTransaction(signature, {
      commitment: 'confirmed',
      maxSupportedTransactionVersion: 0,
    });

    const verification = {
      transactionExists: !!tx,
      statusSuccessful: false,
      expectedWalletInvolved: false,
    };

    if (!tx) {
      return res.status(200).json({
        success: false,
        network: 'devnet',
        signature,
        expectedWalletAddress: expectedWallet.toBase58(),
        verification,
      });
    }

    verification.statusSuccessful = tx.meta?.err == null;

    const accountKeys = tx.transaction?.message?.accountKeys || [];
    verification.expectedWalletInvolved = accountKeys.some(key => {
      if (!key) return false;
      if (typeof key === 'string') return key === expectedWallet.toBase58();
      if (key.pubkey) return key.pubkey.toBase58() === expectedWallet.toBase58();
      return false;
    });

    return res.status(200).json({
      success:
        verification.transactionExists &&
        verification.statusSuccessful &&
        verification.expectedWalletInvolved,
      network: 'devnet',
      signature,
      expectedWalletAddress: expectedWallet.toBase58(),
      slot: tx.slot,
      blockTime: tx.blockTime,
      verification,
    });
  } catch (error) {
    console.error('Verify tx error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to verify transaction',
      error: error.message,
    });
  }
};

module.exports = {
  verifyTx,
};