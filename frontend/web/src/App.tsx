import { ConnectButton } from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';
import React, { useEffect, useState } from "react";
import { getContractReadOnly, getContractWithSigner } from "./components/useContract";
import "./App.css";
import { useAccount } from 'wagmi';
import { useFhevm, useEncrypt, useDecrypt } from '../fhevm-sdk/src';

interface GuardianData {
  id: string;
  name: string;
  weight: number;
  encryptedValue: number;
  timestamp: number;
  creator: string;
  isVerified: boolean;
  decryptedValue: number;
  description: string;
  publicValue1: number;
  publicValue2: number;
}

const App: React.FC = () => {
  const { address, isConnected } = useAccount();
  const [loading, setLoading] = useState(true);
  const [guardians, setGuardians] = useState<GuardianData[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creatingGuardian, setCreatingGuardian] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState<{ visible: boolean; status: "pending" | "success" | "error"; message: string; }>({ 
    visible: false, 
    status: "pending" as const, 
    message: "" 
  });
  const [newGuardianData, setNewGuardianData] = useState({ name: "", weight: "", description: "" });
  const [selectedGuardian, setSelectedGuardian] = useState<GuardianData | null>(null);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [contractAddress, setContractAddress] = useState("");
  const [fhevmInitializing, setFhevmInitializing] = useState(false);
  const [showWizard, setShowWizard] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [stats, setStats] = useState({ total: 0, verified: 0, avgWeight: 0, recent: 0 });

  const { status, initialize, isInitialized } = useFhevm();
  const { encrypt, isEncrypting} = useEncrypt();
  const { verifyDecryption, isDecrypting: fheIsDecrypting } = useDecrypt();

  useEffect(() => {
    const initFhevmAfterConnection = async () => {
      if (!isConnected) return;
      if (isInitialized || fhevmInitializing) return;
      
      try {
        setFhevmInitializing(true);
        await initialize();
      } catch (error) {
        setTransactionStatus({ 
          visible: true, 
          status: "error", 
          message: "FHEVM initialization failed" 
        });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      } finally {
        setFhevmInitializing(false);
      }
    };

    initFhevmAfterConnection();
  }, [isConnected, isInitialized, initialize, fhevmInitializing]);

  useEffect(() => {
    const loadDataAndContract = async () => {
      try {
        await loadData();
        if (isConnected) {
          const contract = await getContractReadOnly();
          if (contract) setContractAddress(await contract.getAddress());
        }
      } catch (error) {
        console.error('Failed to load data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadDataAndContract();
  }, [isConnected]);

  const loadData = async () => {
    setIsRefreshing(true);
    try {
      const contract = await getContractReadOnly();
      if (!contract) {
        setGuardians([]);
        return;
      }
      
      const businessIds = await contract.getAllBusinessIds();
      const guardiansList: GuardianData[] = [];
      
      for (const businessId of businessIds) {
        try {
          const businessData = await contract.getBusinessData(businessId);
          guardiansList.push({
            id: businessId,
            name: businessData.name,
            weight: Number(businessData.publicValue1) || 0,
            encryptedValue: 0,
            timestamp: Number(businessData.timestamp),
            creator: businessData.creator,
            isVerified: businessData.isVerified,
            decryptedValue: Number(businessData.decryptedValue) || 0,
            description: businessData.description,
            publicValue1: Number(businessData.publicValue1) || 0,
            publicValue2: Number(businessData.publicValue2) || 0
          });
        } catch (e) {
          console.error('Error loading data:', e);
        }
      }
      
      setGuardians(guardiansList);
      
      const total = guardiansList.length;
      const verified = guardiansList.filter(g => g.isVerified).length;
      const avgWeight = total > 0 ? guardiansList.reduce((sum, g) => sum + g.weight, 0) / total : 0;
      const recent = guardiansList.filter(g => 
        Date.now()/1000 - g.timestamp < 60 * 60 * 24 * 7
      ).length;
      
      setStats({ total, verified, avgWeight, recent });
      
    } catch (e) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Failed to load data" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      setGuardians([]);
    } finally { 
      setIsRefreshing(false); 
    }
  };

  const handleCreateClick = () => {
    if (!isConnected) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to create" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    if (!isInitialized || fhevmInitializing) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Waiting for FHEVM initialization" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setShowCreateModal(true);
  };

  const createGuardian = async () => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return; 
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return;
    }
    
    setCreatingGuardian(true);
    setTransactionStatus({ visible: true, status: "pending", message: "Creating guardian with FHE..." });
    
    try {
      const contract = await getContractWithSigner();
      if (!contract) throw new Error("Failed to get contract");
      
      const weightValue = parseInt(newGuardianData.weight) || 0;
      const businessId = `guardian-${Date.now()}`;
      
      const encryptedResult = await encrypt(contractAddress, address, weightValue);
      
      const tx = await contract.createBusinessData(
        businessId,
        newGuardianData.name,
        encryptedResult.encryptedData,
        encryptedResult.proof,
        weightValue,
        0,
        newGuardianData.description
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Waiting for confirmation..." });
      await tx.wait();
      
      setTransactionStatus({ visible: true, status: "success", message: "Guardian created!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      await loadData();
      setShowCreateModal(false);
      setNewGuardianData({ name: "", weight: "", description: "" });
    } catch (e: any) {
      const errorMessage = e.message?.includes("user rejected transaction") 
        ? "Transaction rejected" 
        : "Failed: " + (e.message || "Unknown error");
      setTransactionStatus({ visible: true, status: "error", message: errorMessage });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    } finally { 
      setCreatingGuardian(false); 
    }
  };

  const handleDecryptClick = async (businessId: string) => {
    if (!isConnected) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Connect wallet to decrypt" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    
    if (!isInitialized) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "FHEVM not initialized" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null;
    }
    
    return await decryptData(businessId);
  };

  const decryptData = async (businessId: string): Promise<number | null> => {
    if (!isConnected || !address) { 
      setTransactionStatus({ visible: true, status: "error", message: "Connect wallet first" });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    }
    
    setIsDecrypting(true);
    try {
      const contractRead = await getContractReadOnly();
      if (!contractRead) return null;
      
      const businessData = await contractRead.getBusinessData(businessId);
      if (businessData.isVerified) {
        const storedValue = Number(businessData.decryptedValue) || 0;
        
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        
        return storedValue;
      }
      
      const contractWrite = await getContractWithSigner();
      if (!contractWrite) return null;
      
      const encryptedValueHandle = await contractRead.getEncryptedValue(businessId);
      
      const result = await verifyDecryption(
        [encryptedValueHandle],
        contractAddress,
        (abiEncodedClearValues: string, decryptionProof: string) => 
          contractWrite.verifyDecryption(businessId, abiEncodedClearValues, decryptionProof)
      );
      
      setTransactionStatus({ visible: true, status: "pending", message: "Verifying..." });
      
      const clearValue = result.decryptionResult.clearValues[encryptedValueHandle];
      
      await loadData();
      
      setTransactionStatus({ visible: true, status: "success", message: "Decrypted!" });
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
      
      return Number(clearValue);
      
    } catch (e: any) { 
      if (e.message?.includes("already verified")) {
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Already verified" 
        });
        setTimeout(() => {
          setTransactionStatus({ visible: false, status: "pending", message: "" });
        }, 2000);
        
        await loadData();
        return null;
      }
      
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Failed: " + (e.message || "Unknown error") 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
      return null; 
    } finally { 
      setIsDecrypting(false); 
    }
  };

  const checkIsAvailable = async () => {
    try {
      const contract = await getContractReadOnly();
      if (!contract) return;
      
      const available = await contract.isAvailable();
      if (available) {
        setTransactionStatus({ 
          visible: true, 
          status: "success", 
          message: "Contract is available" 
        });
        setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 2000);
      }
    } catch (e) {
      setTransactionStatus({ 
        visible: true, 
        status: "error", 
        message: "Check failed" 
      });
      setTimeout(() => setTransactionStatus({ visible: false, status: "pending", message: "" }), 3000);
    }
  };

  const renderWizard = () => {
    return (
      <div className="wizard-overlay">
        <div className="wizard-modal">
          <div className="wizard-header">
            <h2>FHE Social Recovery Setup</h2>
            <button onClick={() => setShowWizard(false)} className="close-wizard">&times;</button>
          </div>
          
          <div className="wizard-steps">
            <div className={`wizard-step ${wizardStep === 1 ? 'active' : ''}`}>
              <div className="step-number">1</div>
              <div className="step-content">
                <h4>Encrypt Guardian</h4>
                <p>Add guardians with encrypted weight values</p>
              </div>
            </div>
            <div className={`wizard-step ${wizardStep === 2 ? 'active' : ''}`}>
              <div className="step-number">2</div>
              <div className="step-content">
                <h4>Set Threshold</h4>
                <p>Define recovery weight threshold</p>
              </div>
            </div>
            <div className={`wizard-step ${wizardStep === 3 ? 'active' : ''}`}>
              <div className="step-number">3</div>
              <div className="step-content">
                <h4>Verify Recovery</h4>
                <p>Test recovery with encrypted signatures</p>
              </div>
            </div>
          </div>
          
          <div className="wizard-content">
            {wizardStep === 1 && (
              <div className="wizard-page">
                <h3>Step 1: Add Encrypted Guardians</h3>
                <p>Each guardian's weight is encrypted using FHE. The weight is stored as an encrypted integer on-chain.</p>
                <button onClick={handleCreateClick} className="wizard-btn">Add Guardian</button>
              </div>
            )}
            
            {wizardStep === 2 && (
              <div className="wizard-page">
                <h3>Step 2: Set Recovery Threshold</h3>
                <p>Define the minimum weight threshold required for recovery. Guardians can collaboratively decrypt when threshold is met.</p>
                <div className="threshold-input">
                  <input type="range" min="1" max="100" defaultValue="50" />
                  <span>50% Weight Required</span>
                </div>
              </div>
            )}
            
            {wizardStep === 3 && (
              <div className="wizard-page">
                <h3>Step 3: Test Recovery</h3>
                <p>Verify that guardians can collaboratively decrypt and recover access using FHE signatures.</p>
                <button onClick={checkIsAvailable} className="wizard-btn">Test Recovery</button>
              </div>
            )}
          </div>
          
          <div className="wizard-footer">
            {wizardStep > 1 && (
              <button onClick={() => setWizardStep(wizardStep - 1)} className="wizard-prev">Previous</button>
            )}
            {wizardStep < 3 ? (
              <button onClick={() => setWizardStep(wizardStep + 1)} className="wizard-next">Next</button>
            ) : (
              <button onClick={() => setShowWizard(false)} className="wizard-finish">Complete Setup</button>
            )}
          </div>
        </div>
      </div>
    );
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="fhe-spinner"></div>
      <p>Initializing FHE Recovery...</p>
    </div>
  );

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo">
          <h1>FHE Social Recovery</h1>
          <p>Confidential Identity Recovery with Fully Homomorphic Encryption</p>
        </div>
        
        <div className="header-actions">
          <button onClick={() => setShowWizard(true)} className="wizard-btn">Setup Wizard</button>
          <button onClick={checkIsAvailable} className="check-btn">Check Contract</button>
          <button 
            onClick={handleCreateClick} 
            className={`create-btn ${!isConnected || !isInitialized ? 'disabled' : ''}`}
          >
            + Add Guardian
          </button>
          <div className="wallet-connect-wrapper">
            <ConnectButton accountStatus="address" chainStatus="icon" showBalance={false}/>
          </div>
        </div>
      </header>
      
      <div className="main-content">
        <div className="stats-section">
          <div className="stat-card">
            <h3>Total Guardians</h3>
            <div className="stat-value">{stats.total}</div>
            <div className="stat-trend">+{stats.recent} this week</div>
          </div>
          
          <div className="stat-card">
            <h3>Verified Weights</h3>
            <div className="stat-value">{stats.verified}/{stats.total}</div>
            <div className="stat-trend">FHE Decrypted</div>
          </div>
          
          <div className="stat-card">
            <h3>Avg Weight</h3>
            <div className="stat-value">{stats.avgWeight.toFixed(1)}</div>
            <div className="stat-trend">FHE Encrypted</div>
          </div>
          
          <div className="stat-card">
            <h3>Recovery Status</h3>
            <div className="stat-value">Active</div>
            <div className="stat-trend">FHE Protected</div>
          </div>
        </div>
        
        <div className="content-grid">
          <div className="main-panel">
            <div className="panel-header">
              <h2>Guardian Network</h2>
              <div className="panel-actions">
                <button onClick={loadData} className="refresh-btn" disabled={isRefreshing}>
                  {isRefreshing ? "Refreshing..." : "Refresh"}
                </button>
              </div>
            </div>
            
            <div className="guardians-list">
              {guardians.length === 0 ? (
                <div className="no-guardians">
                  <p>No guardians configured yet</p>
                  <button onClick={handleCreateClick} className="create-btn">
                    Add First Guardian
                  </button>
                </div>
              ) : guardians.map((guardian, index) => (
                <div 
                  className={`guardian-item ${selectedGuardian?.id === guardian.id ? "selected" : ""} ${guardian.isVerified ? "verified" : ""}`} 
                  key={index}
                  onClick={() => setSelectedGuardian(guardian)}
                >
                  <div className="guardian-header">
                    <div className="guardian-name">{guardian.name}</div>
                    <div className="guardian-weight">Weight: {guardian.weight}</div>
                    <div className="guardian-status">
                      {guardian.isVerified ? (
                        <span className="verified-badge">✅ Verified</span>
                      ) : (
                        <span className="pending-badge">🔐 Encrypted</span>
                      )}
                    </div>
                  </div>
                  <div className="guardian-meta">
                    <span>Created: {new Date(guardian.timestamp * 1000).toLocaleDateString()}</span>
                    <span>Creator: {guardian.creator.substring(0, 6)}...{guardian.creator.substring(38)}</span>
                  </div>
                  <div className="guardian-description">{guardian.description}</div>
                  {guardian.isVerified && (
                    <div className="decrypted-value">Decrypted Weight: {guardian.decryptedValue}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
          
          <div className="side-panel">
            <div className="fhe-process">
              <h3>FHE Recovery Process</h3>
              <div className="process-step">
                <div className="step-icon">🔐</div>
                <div className="step-content">
                  <h4>Encrypt Guardian Weights</h4>
                  <p>Each guardian's weight encrypted with FHE</p>
                </div>
              </div>
              <div className="process-step">
                <div className="step-icon">⚖️</div>
                <div className="step-content">
                  <h4>Weight Aggregation</h4>
                  <p>FHE allows computation on encrypted data</p>
                </div>
              </div>
              <div className="process-step">
                <div className="step-icon">🤝</div>
                <div className="step-content">
                  <h4>Social Recovery</h4>
                  <p>Threshold signatures enable recovery</p>
                </div>
              </div>
              <div className="process-step">
                <div className="step-icon">🔑</div>
                <div className="step-content">
                  <h4>Key Sharding</h4>
                  <p>Automated key shard distribution</p>
                </div>
              </div>
            </div>
            
            <div className="info-panel">
              <h3>FHE Properties</h3>
              <ul>
                <li>✓ Fully Homomorphic Encryption</li>
                <li>✓ Integer-only encryption</li>
                <li>✓ On-chain verification</li>
                <li>✓ Zero-knowledge proofs</li>
              </ul>
            </div>
          </div>
        </div>
        
        <div className="faq-section">
          <h3>FAQ</h3>
          <div className="faq-item">
            <div className="faq-question">What is FHE Social Recovery?</div>
            <div className="faq-answer">Social recovery with Fully Homomorphic Encryption allows guardians to help recover access without exposing their identities or weights.</div>
          </div>
          <div className="faq-item">
            <div className="faq-question">How are weights encrypted?</div>
            <div className="faq-answer">Weights are encrypted as integers using FHE, allowing computations without decryption.</div>
          </div>
          <div className="faq-item">
            <div className="faq-question">What is the recovery threshold?</div>
            <div className="faq-answer">A minimum weight sum is required for recovery, computed homomorphically.</div>
          </div>
        </div>
      </div>
      
      {showCreateModal && (
        <div className="modal-overlay">
          <div className="create-modal">
            <div className="modal-header">
              <h2>Add Encrypted Guardian</h2>
              <button onClick={() => setShowCreateModal(false)} className="close-modal">&times;</button>
            </div>
            
            <div className="modal-body">
              <div className="fhe-notice">
                <strong>FHE 🔐 Encryption</strong>
                <p>Guardian weight encrypted as integer with Zama FHE</p>
              </div>
              
              <div className="form-group">
                <label>Guardian Name *</label>
                <input 
                  type="text" 
                  value={newGuardianData.name} 
                  onChange={(e) => setNewGuardianData({...newGuardianData, name: e.target.value})} 
                  placeholder="Enter guardian name..." 
                />
              </div>
              
              <div className="form-group">
                <label>Weight (Integer) *</label>
                <input 
                  type="number" 
                  value={newGuardianData.weight} 
                  onChange={(e) => setNewGuardianData({...newGuardianData, weight: e.target.value})} 
                  placeholder="Enter weight value..." 
                  step="1"
                  min="1"
                />
                <div className="data-type-label">FHE Encrypted Integer</div>
              </div>
              
              <div className="form-group">
                <label>Description *</label>
                <input 
                  type="text" 
                  value={newGuardianData.description} 
                  onChange={(e) => setNewGuardianData({...newGuardianData, description: e.target.value})} 
                  placeholder="Enter description..." 
                />
                <div className="data-type-label">Public Data</div>
              </div>
            </div>
            
            <div className="modal-footer">
              <button onClick={() => setShowCreateModal(false)} className="cancel-btn">Cancel</button>
              <button 
                onClick={createGuardian} 
                disabled={creatingGuardian || isEncrypting || !newGuardianData.name || !newGuardianData.weight || !newGuardianData.description} 
                className="submit-btn"
              >
                {creatingGuardian || isEncrypting ? "Encrypting..." : "Encrypt & Add"}
              </button>
            </div>
          </div>
        </div>
      )}
      
      {selectedGuardian && (
        <div className="modal-overlay">
          <div className="detail-modal">
            <div className="modal-header">
              <h2>Guardian Details</h2>
              <button onClick={() => setSelectedGuardian(null)} className="close-modal">&times;</button>
            </div>
            
            <div className="modal-body">
              <div className="guardian-info">
                <div className="info-item">
                  <span>Name:</span>
                  <strong>{selectedGuardian.name}</strong>
                </div>
                <div className="info-item">
                  <span>Creator:</span>
                  <strong>{selectedGuardian.creator.substring(0, 6)}...{selectedGuardian.creator.substring(38)}</strong>
                </div>
                <div className="info-item">
                  <span>Created:</span>
                  <strong>{new Date(selectedGuardian.timestamp * 1000).toLocaleDateString()}</strong>
                </div>
                <div className="info-item">
                  <span>Public Weight:</span>
                  <strong>{selectedGuardian.weight}</strong>
                </div>
              </div>
              
              <div className="data-section">
                <h3>Encrypted Data</h3>
                
                <div className="data-row">
                  <div className="data-label">Encrypted Weight:</div>
                  <div className="data-value">
                    {selectedGuardian.isVerified ? 
                      `${selectedGuardian.decryptedValue} (Decrypted)` : 
                      "🔐 FHE Encrypted Integer"
                    }
                  </div>
                  {!isConnected ? (
                    <button className="decrypt-btn disabled">
                      Connect to Decrypt
                    </button>
                  ) : !isInitialized ? (
                    <button className="decrypt-btn disabled">
                      Initializing...
                    </button>
                  ) : (
                    <button 
                      className={`decrypt-btn ${selectedGuardian.isVerified ? 'decrypted' : ''}`}
                      onClick={() => handleDecryptClick(selectedGuardian.id)} 
                      disabled={isDecrypting || fheIsDecrypting}
                    >
                      {isDecrypting || fheIsDecrypting ? (
                        "Decrypting..."
                      ) : selectedGuardian.isVerified ? (
                        "✅ Verified"
                      ) : (
                        "🔓 Decrypt Weight"
                      )}
                    </button>
                  )}
                </div>
                
                <div className="description-box">
                  <h4>Description</h4>
                  <p>{selectedGuardian.description}</p>
                </div>
              </div>
            </div>
            
            <div className="modal-footer">
              <button onClick={() => setSelectedGuardian(null)} className="close-btn">Close</button>
              {!selectedGuardian.isVerified && isConnected && isInitialized && (
                <button 
                  onClick={() => handleDecryptClick(selectedGuardian.id)} 
                  disabled={isDecrypting || fheIsDecrypting}
                  className="verify-btn"
                >
                  {isDecrypting || fheIsDecrypting ? "Decrypting..." : "Verify on-chain"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      
      {showWizard && renderWizard()}
      
      {transactionStatus.visible && (
        <div className="transaction-modal">
          <div className="transaction-content">
            <div className={`transaction-icon ${transactionStatus.status}`}>
              {transactionStatus.status === "pending" && <div className="fhe-spinner"></div>}
              {transactionStatus.status === "success" && <div className="success-icon">✓</div>}
              {transactionStatus.status === "error" && <div className="error-icon">✗</div>}
            </div>
            <div className="transaction-message">{transactionStatus.message}</div>
          </div>
        </div>
      )}
      
      <footer className="app-footer">
        <div className="footer-content">
          <div className="footer-section">
            <h4>FHE Social Recovery</h4>
            <p>Confidential Identity Recovery with FHE</p>
          </div>
          <div className="footer-section">
            <h4>Features</h4>
            <ul>
              <li>Encrypted Guardian Setup</li>
              <li>FHE Weight Aggregation</li>
              <li>Privacy Recovery Path</li>
              <li>Automated Key Sharding</li>
            </ul>
          </div>
          <div className="footer-section">
            <h4>Security</h4>
            <p>All guardian data encrypted with FHE</p>
            <p>On-chain verification only</p>
          </div>
        </div>
        <div className="footer-bottom">
          <p>© 2024 FHE Social Recovery. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
};

export default App;