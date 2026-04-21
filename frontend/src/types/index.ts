// 文件信息类型
export interface FileInfo {
  original_path: string;
  file_name: string;
  file_extension: string;
  file_type: string;
  file_size: number;
  modified_time: string;
  created_time: string;
  parent_directory: string;
  experiment_date: string;
  experiment_number: string;
  sample_number: string;
  version: string;
  extraction_status: 'complete' | 'partial';
}

// 重命名计划类型
export interface RenamePlan {
  original_path: string;
  original_name: string;
  new_name: string;
  new_path: string;
  file_size: number;
  modified_time: string;
}

// 重复文件组类型
export interface DuplicateGroup {
  group_id: number;
  file_hash: string;
  file_count: number;
  files: FileInfo[];
}

// 扫描结果类型
export interface ScanResult {
  files: FileInfo[];
  total_count: number;
  complete_count: number;
  partial_count: number;
}

// 重命名预览结果类型
export interface RenamePreviewResult {
  rename_plan: RenamePlan[];
  conflicts: Record<string, RenamePlan[]>;
  total_count: number;
  conflict_count: number;
}

// 重复文件检测结果类型
export interface DuplicateDetectionResult {
  duplicate_groups: DuplicateGroup[];
  total_groups: number;
  total_files: number;
  recoverable_size: number;
}

// 任务状态类型
export interface TaskStatus {
  status: 'idle' | 'processing' | 'completed' | 'error';
  message: string;
  progress: number;
  result: any;
}

// API 响应类型
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}
