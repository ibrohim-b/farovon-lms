import React, { useEffect, useRef } from 'react';
import { driver } from 'driver.js';
import 'driver.js/dist/driver.css';
import { useAuth } from '../../hooks/useAuth';
import api from '../../services/api';

const TourGuide: React.FC = () => {
    const { user, login } = useAuth();
    const driverObj = useRef<any>(null);

    useEffect(() => {
        // Only run tour for users who haven't seen it
        if (user && !user.has_seen_onboarding_tour && (user.role === 'EMPLOYEE' || user.role === 'INTERN')) {
            // Small timeout to ensure DOM elements are fully loaded
            const timer = setTimeout(() => {
                driverObj.current = driver({
                    showProgress: true,
                    steps: [
                        {
                            element: '#tour-dashboard',
                            popover: {
                                title: 'Welcome to FAROVON LMS',
                                description: 'Here is your Dashboard where you can see your current progress and paths.',
                                side: 'top',
                                align: 'start'
                            }
                        },
                        {
                            element: '#tour-mandatory',
                            popover: {
                                title: 'Mandatory Training',
                                description: 'These are courses assigned to you that must be completed. For new hires, start here!',
                                side: 'bottom',
                                align: 'start'
                            }
                        },
                        {
                            element: '#tour-catalog',
                            popover: {
                                title: 'Browse Catalog',
                                description: 'Explore all optional courses available to further your development.',
                                side: 'top',
                                align: 'start'
                            }
                        },
                        {
                            element: '#tour-sidebar-profile',
                            popover: {
                                title: 'Your Achievements',
                                description: 'Track your points, badges, and rewards as you learn.',
                                side: 'right',
                                align: 'center'
                            }
                        }
                    ],
                    onDestroyStarted: () => {
                        if (!driverObj.current?.hasNextStep() || confirm("Are you sure you want to exit the tour?")) {
                            driverObj.current?.destroy();
                            markTourComplete();
                        }
                    }
                });

                // Add dummy IDs dynamically or expect them in the components
                driverObj.current.drive();
            }, 1000);

            return () => clearTimeout(timer);
        }
    }, [user]);

    const markTourComplete = async () => {
        try {
            if (user?.has_seen_onboarding_tour) return;
            await api.post('/users/tour-complete');
            // Update local state without full reload
            const token = localStorage.getItem('token');
            if (token) login(token); // refresh
        } catch (error) {
            console.error('Failed to mark tour as complete', error);
        }
    };

    return null; // TourGuide is purely functional based on overlays
};

export default TourGuide;
