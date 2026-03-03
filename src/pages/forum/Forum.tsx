import React from 'react';
import { ForumList } from '../../components/features/ForumList';
import MainLayout from '../../components/layout/MainLayout';

export const Forum: React.FC = () => {
  return (
    <MainLayout>
      <ForumList />
    </MainLayout>
  );
};
