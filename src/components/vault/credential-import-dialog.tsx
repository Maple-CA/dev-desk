'use client';

import { useState, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Loader2, Upload, FileSpreadsheet, AlertCircle, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';
import { batchImportCredentials } from '@/actions/credentials';
import { useVaultStore } from '@/store/vault';

interface ImportRow {
  title: string;
  url: string;
  username: string;
  password: string;
  note: string;
}

interface ImportResult {
  imported: number;
  failed: number;
  errors: string[];
}

const COLUMN_HEADERS = ['name', 'url', 'username', 'password', 'note'] as const;

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (inQuotes) {
      if (char === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
  }
  result.push(current.trim());
  return result;
}

function parseCSV(text: string): ImportRow[] {
  const raw = text.replace(/^\uFEFF/, '').trim();
  if (!raw) return [];

  const lines = raw.split(/\r?\n/);
  if (lines.length === 0) return [];

  let dataStartIndex = 0;
  const firstLine = parseCSVLine(lines[0]);
  const hasHeader =
    firstLine.length >= 4 &&
    firstLine[0].toLowerCase() === 'name' &&
    firstLine[1].toLowerCase() === 'url';

  if (hasHeader) {
    dataStartIndex = 1;
  }

  const rows: ImportRow[] = [];
  for (let i = dataStartIndex; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const cols = parseCSVLine(line);
    if (cols.length < 4) continue;

    const [name, url, username, password] = cols;
    const note = cols[4] || '';

    if (!name && !url && !username && !password) continue;

    rows.push({
      title: (name || '').trim(),
      url: (url || '').trim(),
      username: (username || '').trim(),
      password: (password || ''),
      note: (note || '').trim(),
    });
  }

  return rows;
}

interface CredentialImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImported: () => void;
}

export function CredentialImportDialog({ open, onOpenChange, onImported }: CredentialImportDialogProps) {
  const [step, setStep] = useState<'select' | 'preview' | 'importing' | 'result'>('select');
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [result, setResult] = useState<ImportResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const getDekBase64 = useVaultStore((s) => s.getDekBase64);

  function reset() {
    setStep('select');
    setRows([]);
    setResult(null);
  }

  function handleClose() {
    reset();
    onOpenChange(false);
  }

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      try {
        const parsed = parseCSV(text);
        if (parsed.length === 0) {
          toast.error('CSV 文件中没有可导入的数据');
          return;
        }
        setRows(parsed);
        setStep('preview');
      } catch {
        toast.error('CSV 文件解析失败，请检查文件格式');
      }
    };
    reader.onerror = () => {
      toast.error('文件读取失败');
    };
    reader.readAsText(file);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, []);

  async function handleImport() {
    const dekBase64 = getDekBase64();
    if (!dekBase64) {
      toast.error('工作台未解锁');
      return;
    }

    setStep('importing');
    try {
      const res = await batchImportCredentials(rows, dekBase64);
      setResult(res);
      setStep('result');
      if (res.imported > 0) {
        toast.success(`成功导入 ${res.imported} 条凭证`);
        onImported();
      }
      if (res.failed > 0) {
        toast.error(`${res.failed} 条导入失败`);
      }
    } catch {
      toast.error('导入失败，请重试');
      setStep('preview');
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl">
        {step === 'select' && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Upload className="h-5 w-5" />
                导入凭证
              </DialogTitle>
              <DialogDescription>
                选择从 Chrome 浏览器导出的 CSV 密码文件，文件应包含 name、url、username、password、note 五列。
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col items-center justify-center py-8 px-4 border-2 border-dashed border-muted-foreground/25 rounded-lg cursor-pointer hover:border-muted-foreground/50 transition-colors"
              onClick={() => fileInputRef.current?.click()}
            >
              <FileSpreadsheet className="h-10 w-10 text-muted-foreground mb-3" />
              <p className="text-sm font-medium">点击选择 CSV 文件</p>
              <p className="text-xs text-muted-foreground mt-1">或拖放文件到此处</p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={handleFileChange}
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={handleClose}>取消</Button>
            </DialogFooter>
          </>
        )}

        {step === 'preview' && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5" />
                预览导入数据
              </DialogTitle>
              <DialogDescription>
                共解析出 {rows.length} 条凭证，请确认后点击导入。所有凭证将使用「第三方导入」标签。
              </DialogDescription>
            </DialogHeader>
            <div className="max-h-64 overflow-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted sticky top-0">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium text-muted-foreground text-xs">#</th>
                    <th className="text-left px-3 py-2 font-medium text-muted-foreground text-xs">标题</th>
                    <th className="text-left px-3 py-2 font-medium text-muted-foreground text-xs">地址</th>
                    <th className="text-left px-3 py-2 font-medium text-muted-foreground text-xs">用户名</th>
                    <th className="text-left px-3 py-2 font-medium text-muted-foreground text-xs">密码</th>
                    <th className="text-left px-3 py-2 font-medium text-muted-foreground text-xs">备注</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 50).map((row, i) => (
                    <tr key={i} className="border-t hover:bg-muted/50">
                      <td className="px-3 py-1.5 text-muted-foreground">{i + 1}</td>
                      <td className="px-3 py-1.5 max-w-[120px] truncate" title={row.title}>{row.title}</td>
                      <td className="px-3 py-1.5 max-w-[150px] truncate" title={row.url}>{row.url}</td>
                      <td className="px-3 py-1.5 max-w-[100px] truncate" title={row.username}>{row.username}</td>
                      <td className="px-3 py-1.5 text-muted-foreground">{row.password ? '***' : '-'}</td>
                      <td className="px-3 py-1.5 max-w-[80px] truncate" title={row.note}>{row.note || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length > 50 && (
                <p className="text-xs text-muted-foreground text-center py-2">
                  ...还有 {rows.length - 50} 条未显示
                </p>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setStep('select')}>
                重新选择
              </Button>
              <Button onClick={handleImport}>
                <Upload className="mr-2 h-4 w-4" />
                导入 {rows.length} 条凭证
              </Button>
            </DialogFooter>
          </>
        )}

        {step === 'importing' && (
          <>
            <DialogHeader>
              <DialogTitle>正在导入...</DialogTitle>
              <DialogDescription>正在加密并写入数据库，请稍候。</DialogDescription>
            </DialogHeader>
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          </>
        )}

        {step === 'result' && result && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {result.failed === 0 ? (
                  <CheckCircle className="h-5 w-5 text-green-500" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-orange-500" />
                )}
                导入完成
              </DialogTitle>
              <DialogDescription>
                成功 {result.imported} 条{result.failed > 0 && `，失败 ${result.failed} 条`}
              </DialogDescription>
            </DialogHeader>
            {result.errors.length > 0 && (
              <div className="max-h-48 overflow-auto rounded-lg border p-3">
                <ul className="space-y-1">
                  {result.errors.map((err, i) => (
                    <li key={i} className="text-xs text-muted-foreground">{err}</li>
                  ))}
                </ul>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={handleClose}>关闭</Button>
              <Button onClick={() => { reset(); setStep('select'); }}>
                继续导入
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
