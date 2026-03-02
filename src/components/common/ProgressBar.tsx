import React from 'react';

interface ProgressBarProps {
    progress: number; // 0 to 100
    label?: string;
    showText?: boolean;
    color?: string; // e.g., 'bg-blue-500', 'bg-green-500'
    height?: string;
}

const ProgressBar: React.FC<ProgressBarProps> = ({
    progress,
    label,
    showText = true,
    color = 'bg-[var(--color-primary)]',
    height = 'h-2.5',
}) => {
    const clampedProgress = Math.min(Math.max(progress, 0), 100);

    return (
        <div className="w-full">
            {(label || showText) && (
                <div className="flex justify-between items-center mb-1">
                    {label && <span className="text-sm font-medium text-gray-700">{label}</span>}
                    {showText && <span className="text-sm font-medium text-gray-700">{clampedProgress}%</span>}
                </div>
            )}
            <div className={`w-full bg-gray-200 rounded-full ${height} overflow-hidden`}>
                <div
                    className={`${height} ${color} rounded-full transition-all duration-500 ease-out`}
                    style={{ width: `${clampedProgress}%` }}
                ></div>
            </div>
        </div>
    );
};

export default ProgressBar;
