import React, { useState } from 'react';

interface ParameterConfigProps {
  renamePattern: string;
  onRenamePatternChange: (pattern: string) => void;
  fastDuplicateMode: boolean;
  onFastDuplicateModeChange: (mode: boolean) => void;
  onGenerateRenamePreview: () => void;
  onDetectDuplicates: () => void;
  hasFiles: boolean;
  isProcessing: boolean;
}

const ParameterConfig: React.FC<ParameterConfigProps> = ({
  renamePattern,
  onRenamePatternChange,
  fastDuplicateMode,
  onFastDuplicateModeChange,
  onGenerateRenamePreview,
  onDetectDuplicates,
  hasFiles,
  isProcessing
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const presetPatterns = [
    {
      label: '默认模式',
      pattern: '{date}_{exp}_{sample}_v{version}{ext}',
      description: '2023-01-15_001_001_v1.0.csv'
    },
    {
      label: '简洁模式',
      pattern: 'exp{exp}_{date}_sample{sample}{ext}',
      description: 'exp001_2023-01-15_sample001.csv'
    },
    {
      label: '日期优先',
      pattern: '{date}_experiment{exp}{ext}',
      description: '2023-01-15_experiment001.csv'
    }
  ];

  const patternVariables = [
    { key: '{date}', description: '实验日期，如 2023-01-15' },
    { key: '{exp}', description: '实验编号，如 001' },
    { key: '{sample}', description: '样本编号，如 001' },
    { key: '{version}', description: '版本号，如 1.0' },
    { key: '{name}', description: '原始文件名（不含扩展名）' },
    { key: '{ext}', description: '文件扩展名，如 .csv' }
  ];

  return (
    <div className="card">
      <h2>参数配置</h2>
      
      <div className="row">
        <div className="col">
          <div className="form-group">
            <label className="form-label" htmlFor="renamePattern">
              重命名模式
            </label>
            <input
              id="renamePattern"
              type="text"
              className="form-input"
              value={renamePattern}
              onChange={(e) => onRenamePatternChange(e.target.value)}
              disabled={isProcessing}
            />
            <small style={{ color: '#666', marginTop: '4px', display: 'block' }}>
              可用变量：{patternVariables.map(v => v.key).join(', ')}
            </small>
          </div>

          <div className="form-group">
            <label className="form-label">预设模式</label>
            <div className="btn-group">
              {presetPatterns.map((preset, index) => (
                <button
                  key={index}
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onRenamePatternChange(preset.pattern)}
                  disabled={isProcessing}
                  title={preset.description}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="col">
          <div className="form-group">
            <label className="form-label">重复检测选项</label>
            <label className="form-checkbox">
              <input
                type="checkbox"
                checked={fastDuplicateMode}
                onChange={(e) => onFastDuplicateModeChange(e.target.checked)}
                disabled={isProcessing}
              />
              快速模式（仅基于文件大小，不计算哈希）
            </label>
            <small style={{ color: '#666', marginTop: '4px', display: 'block' }}>
              快速模式速度快，但可能误判；精确模式计算文件哈希，速度较慢但更准确。
            </small>
          </div>
        </div>
      </div>

      <button
        type="button"
        className="btn btn-secondary"
        onClick={() => setShowAdvanced(!showAdvanced)}
        style={{ marginTop: '10px' }}
      >
        {showAdvanced ? '隐藏高级说明' : '显示高级说明'}
      </button>

      {showAdvanced && (
        <div className="card" style={{ marginTop: '15px', background: '#f8f9fa' }}>
          <h3>重命名模式变量说明</h3>
          <table className="table" style={{ fontSize: '13px' }}>
            <thead>
              <tr>
                <th>变量</th>
                <th>说明</th>
                <th>示例值</th>
              </tr>
            </thead>
            <tbody>
              {patternVariables.map((variable, index) => (
                <tr key={index}>
                  <td><code>{variable.key}</code></td>
                  <td>{variable.description}</td>
                  <td>
                    {variable.key === '{date}' && '2023-01-15'}
                    {variable.key === '{exp}' && '001'}
                    {variable.key === '{sample}' && '001'}
                    {variable.key === '{version}' && '1.0'}
                    {variable.key === '{name}' && 'data_file'}
                    {variable.key === '{ext}' && '.csv'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="btn-group" style={{ marginTop: '20px' }}>
        <button
          type="button"
          className="btn btn-primary"
          onClick={onGenerateRenamePreview}
          disabled={!hasFiles || isProcessing}
        >
          {isProcessing ? '处理中...' : '生成重命名预览'}
        </button>
        
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onDetectDuplicates}
          disabled={!hasFiles || isProcessing}
        >
          {isProcessing ? '检测中...' : '检测重复文件'}
        </button>
      </div>
    </div>
  );
};

export default ParameterConfig;
