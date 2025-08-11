import { useState, useEffect, useContext, createContext, ReactNode } from 'react';
import { Environment } from '../types/environment';
import { environmentService } from '../services/environmentService';

interface EnvironmentContextType {
  currentEnvironment: Environment | null;
  environments: Environment[];
  setCurrentEnvironment: (environment: Environment) => void;
  loading: boolean;
  error: string | null;
  refreshEnvironments: () => Promise<void>;
}

const EnvironmentContext = createContext<EnvironmentContextType | undefined>(undefined);

export const useEnvironment = () => {
  const context = useContext(EnvironmentContext);
  if (context === undefined) {
    throw new Error('useEnvironment must be used within an EnvironmentProvider');
  }
  return context;
};

interface EnvironmentProviderProps {
  children: ReactNode;
}

export const EnvironmentProvider: React.FC<EnvironmentProviderProps> = ({ children }) => {
  const [currentEnvironment, setCurrentEnvironmentState] = useState<Environment | null>(null);
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const setCurrentEnvironment = (environment: Environment) => {
    setCurrentEnvironmentState(environment);
    localStorage.setItem('currentEnvironment', JSON.stringify(environment));
  };

  const refreshEnvironments = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await environmentService.getEnvironments();
      setEnvironments(data.environments);
      
      // Set default environment if none is selected
      if (!currentEnvironment && data.environments.length > 0) {
        const defaultEnv = data.environments.find(env => env.slug === 'production') || data.environments[0];
        setCurrentEnvironment(defaultEnv);
      }
    } catch (err) {
      setError('Failed to load environments');
      console.error('Error loading environments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Load current environment from localStorage
    const stored = localStorage.getItem('currentEnvironment');
    if (stored) {
      try {
        setCurrentEnvironmentState(JSON.parse(stored));
      } catch (error) {
        console.error('Error parsing stored environment:', error);
      }
    }

    // Load environments
    refreshEnvironments();
  }, []);

  const value: EnvironmentContextType = {
    currentEnvironment,
    environments,
    setCurrentEnvironment,
    loading,
    error,
    refreshEnvironments,
  };

  return (
    <EnvironmentContext.Provider value={value}>
      {children}
    </EnvironmentContext.Provider>
  );
};