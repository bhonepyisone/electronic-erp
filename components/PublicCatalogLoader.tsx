import React from 'react';
import UniversalLoader from './UniversalLoader';

const PublicCatalogLoader: React.FC<{
  compact?: boolean;
  companyName?: string;
  companyLogo?: string;
}> = ({ compact = false }) => (
  <div className={`${compact ? 'py-6' : 'py-10'}`}>
    <UniversalLoader size="lg" label={null} />
  </div>
);

export default PublicCatalogLoader;
