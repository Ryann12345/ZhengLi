import React from 'react';
import type { TaskStatus } from '../types';

interface StatusIndicatorProps {
  status: TaskStatus;
}

const StatusIndicator: React.FC<StatusIndicatorProps> = ({ status }) => {
  const getStatusIcon = () => {
    switch (status.status) {
      case 'processing':
        return <div className="status-spinner"></div>;
      case 'completed':
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#27ae60" strokeWidth="2">
            <circle cx="12" cy="12" r="10"></circle>
            <polyline points="16,6 12,14 8,10"></polyline>
          </svg>
        );
      case 'error':
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#e74c3c" strokeWidth="2">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="15" y1="9" x2="9" y2="15"></line>
            <line x1="9" y1="9" x2="15" y2="15"></line>
          </svg>
        );
      default:
        return (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#7f8c8d" strokeWidth="2">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="8" x2="12" y2="12"></line>
            <line x1="12" y1="16" x2="12.01" y2="16"></line>
          </svg>
        );
    }
  };

  const getStatusText = () => {
    switch (status.status) {
      case 'processing':
        return '处理中';
      case 'completed':
        return '完成';
      case 'error':
        return '错误';
      default:
        return '空闲';
    }
  };

  return (
    <div className={`status-indicator ${status.status}`}>
      {getStatusIcon()}
      <div>
        <strong>{getStatusText()}</strong>
        {status.message && <span> - {status.message}</span>}
      </div>
      {status.progress > 0 && (
        <div className="progress-bar">
          <div 
            className="progress-bar-fill" 
            style={{ width: `${status.progress}%` }}
          ></div>
        </div>
      )}
    </div>
  );
};

export default StatusIndicator;
