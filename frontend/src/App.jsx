import { useState } from 'react';
import { ExtensionManager } from './components/ExtensionManager';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import './App.css';

function App() {
  const [selectedExtension, setSelectedExtension] = useState(null);

  // Mock extensions data
  const extensions = [
    {
      id: 1,
      name: 'PMI People Connection Automation',
      description: 'Automate sending connection requests on PMI.org',
      userId: 'josebaratopmp',
      status: 'active',
      icon: 'zap',
    },
  ];

  const handleSelectExtension = (extension) => {
    setSelectedExtension(extension);
  };

  const handleBack = () => {
    setSelectedExtension(null);
  };

  return (
    <>
      {selectedExtension ? (
        <AnalyticsDashboard extension={selectedExtension} onBack={handleBack} />
      ) : (
        <ExtensionManager extensions={extensions} onSelectExtension={handleSelectExtension} />
      )}
    </>
  );
}

export default App;
