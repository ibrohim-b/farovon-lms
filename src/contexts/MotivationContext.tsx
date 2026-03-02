import React, { createContext, useState, useEffect, useContext } from 'react';
import type { ReactNode } from 'react';
import { AuthContext } from './AuthContext';
// Note: In a real app we would sync this with the backend. For this mock UI, we will keep it simple and local, 
// and only fetch from backend if the endpoints existed. Currently, the Python mock backend doesn't have 
// motivation endpoints, so we will manage it in local state for frontend demonstration purposes.

export interface Achievement {
    id: string;
    title: string;
    description: string;
    icon: string;
    dateEarned: string;
}

interface MotivationContextType {
    points: number;
    achievements: Achievement[];
    awardPoints: (amount: number) => void;
    unlockAchievement: (achievement: Achievement) => void;
    redeemReward: (cost: number) => boolean;
}

export const MotivationContext = createContext<MotivationContextType | undefined>(undefined);

export const MotivationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const authContext = useContext(AuthContext);
    const [points, setPoints] = useState(0);
    const [achievements, setAchievements] = useState<Achievement[]>([]);

    // Initialize with some mock data when user changes
    useEffect(() => {
        if (authContext?.user?.role === 'EMPLOYEE' || authContext?.user?.role === 'INTERN') {
            setPoints(150);
            setAchievements([
                {
                    id: '1',
                    title: 'First Login',
                    description: 'Logged into the platform for the first time.',
                    icon: '🚀',
                    dateEarned: new Date().toISOString(),
                }
            ]);
        } else {
            setPoints(0);
            setAchievements([]);
        }
    }, [authContext?.user]);

    const awardPoints = (amount: number) => {
        setPoints(prev => prev + amount);
    };

    const unlockAchievement = (achievement: Achievement) => {
        setAchievements(prev => [...prev, achievement]);
    };

    const redeemReward = (cost: number) => {
        if (points >= cost) {
            setPoints(prev => prev - cost);
            return true;
        }
        return false;
    };

    return (
        <MotivationContext.Provider value={{ points, achievements, awardPoints, unlockAchievement, redeemReward }}>
            {children}
        </MotivationContext.Provider>
    );
};
