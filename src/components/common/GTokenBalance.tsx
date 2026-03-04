import React, { useEffect, useState } from 'react';
import api from '../../services/api';

const GTokenBalance: React.FC<{ className?: string; showLabel?: boolean; variant?: 'small' | 'large' }> = ({
    className = '',
    showLabel = true,
    variant = 'small',
}) => {
    const [balance, setBalance] = useState<number | null>(null);

    useEffect(() => {
        api.get('/gamification/me')
            .then(res => setBalance(res.data.balance))
            .catch(() => setBalance(null));
    }, []);

    if (balance === null) return null;

    if (variant === 'large') {
        return (
            <div className={`flex items-center gap-2 ${className}`}>
                <span className="text-yellow-400 text-3xl leading-none">⭐</span>
                <span className="font-black text-4xl tabular-nums text-gray-900 leading-none" style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                    {balance.toLocaleString()}
                </span>
                {showLabel && <span className="text-sm font-bold text-gray-400 uppercase tracking-widest mt-2 ml-1">pts</span>}
            </div>
        );
    }

    return (
        <div className={`flex items-center gap-1.5 ${className}`}>
            <span className="text-yellow-400 text-base leading-none">⭐</span>
            <span className="font-bold text-sm tabular-nums">{balance.toLocaleString()}</span>
            {showLabel && <span className="text-xs opacity-60 font-medium">pts</span>}
        </div>
    );
};

export default GTokenBalance;
