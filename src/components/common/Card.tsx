import React from 'react';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
    children: React.ReactNode;
    hoverable?: boolean;
}

const Card: React.FC<CardProps> = ({ children, hoverable = false, className = '', ...props }) => {
    return (
        <div
            className={`bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden ${hoverable ? 'transition-transform duration-200 hover:-translate-y-1 hover:shadow-md cursor-pointer' : ''
                } ${className}`}
            {...props}
        >
            {children}
        </div>
    );
};

export default Card;
