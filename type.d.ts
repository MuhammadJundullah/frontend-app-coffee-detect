import { ElementType } from 'react';

/**
 * Defines the possible status states for the application.
 */
export type StatusType = 'idle' | 'connecting' | 'active' | 'uploading' | 'error';

/**
 * Defines the types of media that can be uploaded and detected.
 */
export type UploadResultType = 'image' | 'video';

/**
 * Defines the props for the Modal component.
 */
export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string | null;
  imageType: UploadResultType | null;
}

/**
 * Defines the structure for status information returned by the getStatusInfo function.
 */
export interface StatusInfo {
  color: string;
  text: string;
  icon: ElementType;
}

/**
 * Defines the state variables for the main App component.
 */
export interface AppState {
  isCamera: boolean;
  isAnalyzing: boolean;
  status: StatusType;
  error: string | null;
  uploadResultUrl: string | null;
  localImageUrl: string | null;
  uploadProgress: number;
  isModalOpen: boolean;
  uploadResultType: UploadResultType | null;
}
