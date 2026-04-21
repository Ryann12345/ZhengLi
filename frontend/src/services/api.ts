import axios from 'axios';
import type {
  FileInfo,
  ScanResult,
  RenamePreviewResult,
  DuplicateDetectionResult,
  TaskStatus,
  ApiResponse
} from '../types';

const API_BASE_URL = '/api';

// 创建 axios 实例
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000, // 60 秒超时
  headers: {
    'Content-Type': 'application/json',
  },
});

// 扫描目录
export const scanDirectory = async (
  directory: string,
  recursive: boolean = true
): Promise<ApiResponse<ScanResult>> => {
  const response = await api.post('/scan', { directory, recursive });
  return response.data;
};

// 生成重命名预览
export const generateRenamePreview = async (
  files: FileInfo[],
  renamePattern?: string
): Promise<ApiResponse<RenamePreviewResult>> => {
  const response = await api.post('/rename-preview', { files, rename_pattern: renamePattern });
  return response.data;
};

// 执行重命名
export const executeRename = async (
  renamePlan: any[],
  skipConflicts: boolean = true
): Promise<ApiResponse<{ success_count: number; fail_count: number; errors: string[] }>> => {
  const response = await api.post('/execute-rename', { 
    rename_plan: renamePlan, 
    skip_conflicts: skipConflicts 
  });
  return response.data;
};

// 检测重复文件
export const detectDuplicates = async (
  files: FileInfo[],
  fastMode: boolean = false
): Promise<ApiResponse<DuplicateDetectionResult>> => {
  const response = await api.post('/detect-duplicates', { files, fast_mode: fastMode });
  return response.data;
};

// 生成文件索引
export const generateIndex = async (
  files: FileInfo[],
  outputPath: string,
  outputFormat: string = 'csv'
): Promise<ApiResponse<void>> => {
  const response = await api.post('/generate-index', { 
    files, 
    output_path: outputPath, 
    output_format: outputFormat 
  });
  return response.data;
};

// 获取任务状态
export const getTaskStatus = async (): Promise<TaskStatus> => {
  const response = await api.get('/status');
  return response.data;
};

// 重置任务状态
export const resetTaskStatus = async (): Promise<TaskStatus> => {
  const response = await api.post('/reset-status');
  return response.data;
};

export default api;
