import { isConfigured, supabase } from './supabaseClient';

export interface SelectedAttachment {
  file: File;
  name: string;
  type: 'file' | 'image';
  sizeStr: string;
}

export async function uploadArticleAttachments(files: SelectedAttachment[]) {
  const attachments: { name: string; type: 'file' | 'image'; size: string; url: string }[] = [];
  if (files.length === 0) return attachments;

  if (!isConfigured) {
    throw new Error(`파일 저장소에 연결할 수 없어 송출 요청을 등록하지 않았습니다.\n\n${files.map(file => file.name).join('\n')}`);
  }

  const storage = supabase.storage.from('etoos-news');
  const uploadedPaths: string[] = [];
  const failedFiles: string[] = [];

  for (const { file, name, type, sizeStr } of files) {
    const extension = /\.[a-z0-9]+$/i.exec(name)?.[0] ?? '';
    const path = `etoos_${Date.now()}_${Math.random().toString(36).slice(2, 10)}${extension}`;

    try {
      const { data, error } = await storage.upload(path, file, { cacheControl: '3600', upsert: false });
      if (error || !data) throw error ?? new Error('Missing upload result');

      uploadedPaths.push(path);
      const { data: { publicUrl } } = storage.getPublicUrl(path);
      attachments.push({ name, type, size: sizeStr, url: publicUrl });
    } catch (error) {
      failedFiles.push(name);
      console.error(`파일 [${name}] 업로드 실패:`, error);
    }
  }

  if (failedFiles.length > 0) {
    if (uploadedPaths.length > 0) {
      try {
        const { error } = await storage.remove(uploadedPaths);
        if (error) throw error;
      } catch (error) {
        console.error('미등록 첨부파일 정리 실패:', error);
      }
    }
    throw new Error(`첨부파일 업로드에 실패해 송출 요청을 등록하지 않았습니다.\n\n실패한 파일:\n${failedFiles.join('\n')}\n\n파일을 확인한 뒤 다시 등록해 주세요.`);
  }

  return attachments;
}
