import React, { useState } from 'react';

interface DirectoryInputProps {
  onScan: (directory: string, recursive: boolean) => void;
  isScanning: boolean;
}

const DirectoryInput: React.FC<DirectoryInputProps> = ({ onScan, isScanning }) => {
  const [directory, setDirectory] = useState<string>('');
  const [recursive, setRecursive] = useState<boolean>(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (directory.trim()) {
      onScan(directory.trim(), recursive);
    }
  };

  const handleQuickSelect = (path: string) => {
    setDirectory(path);
  };

  return (
    <div className="card">
      <h2>目录扫描</h2>
      
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label" htmlFor="directory">
            目录路径
          </label>
          <input
            id="directory"
            type="text"
            className="form-input"
            placeholder="请输入要扫描的目录路径，例如：C:\Users\Documents\data"
            value={directory}
            onChange={(e) => setDirectory(e.target.value)}
            disabled={isScanning}
          />
        </div>

        <div className="form-group">
          <label className="form-checkbox">
            <input
              type="checkbox"
              checked={recursive}
              onChange={(e) => setRecursive(e.target.checked)}
              disabled={isScanning}
            />
            递归扫描子目录
          </label>
        </div>

        <div className="form-group">
          <label className="form-label">快速选择（示例）</label>
          <div className="btn-group">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => handleQuickSelect('sample_data')}
              disabled={isScanning}
            >
              示例数据目录
            </button>
          </div>
        </div>

        <button
          type="submit"
          className="btn btn-primary"
          disabled={isScanning || !directory.trim()}
        >
          {isScanning ? (
            <>
              <div className="status-spinner" style={{ width: '16px', height: '16px' }}></div>
              扫描中...
            </>
          ) : (
            '开始扫描'
          )}
        </button>
      </form>
    </div>
  );
};

export default DirectoryInput;
