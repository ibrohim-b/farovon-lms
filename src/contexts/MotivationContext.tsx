import React, { createContext, useState, useEffect, useContext } from 'react';
import type { ReactNode } from 'react';
import { AuthContext } from './AuthContext';
import api from '../services/api';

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

    // Fetch actual points from backend
    useEffect(() => {
        const fetchPoints = async () => {
            if (authContext?.user?.role === 'EMPLOYEE' || authContext?.user?.role === 'INTERN') {
                try {
                    const response = await api.get('/gamification/me');
                    setPoints(response.data.balance || 0);
                    setAchievements([
                        {
                            id: '1',
                            title: 'First Login',
                            description: 'Logged into the platform for the first time.',
                            icon: '🚀',
                            dateEarned: new Date().toISOString(),
                        }
                    ]);
                } catch (error) {
                    console.error('Failed to fetch points:', error);
                    setPoints(0);
                }
            } else {
                setPoints(0);
                setAchievements([]);
            }
        };
        fetchPoints();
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
