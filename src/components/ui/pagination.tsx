import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PaginationProps {
  page: number;
  total: number;
  pageSize: number;
  onChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  className?: string;
}

export function Pagination({
  page,
  total,
  pageSize,
  onChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50],
  className,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className={cn('flex items-center justify-between text-xs text-muted-foreground', className)}>
      {onPageSizeChange ? (
        <div className="flex items-center gap-1">
          {pageSizeOptions.map((size) => (
            <button
              key={size}
              className={cn(
                'px-2 py-0.5 rounded text-xs transition-colors',
                pageSize === size
                  ? 'bg-foreground text-background'
                  : 'hover:bg-muted'
              )}
              onClick={() => onPageSizeChange(size)}
            >
              {size}条/页
            </button>
          ))}
        </div>
      ) : (
        <span />
      )}

      {totalPages > 1 && (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="h-7 w-7"
            disabled={page <= 1}
            onClick={() => onChange(page - 1)}
          >
            <ChevronLeft className="h-3 w-3" />
          </Button>
          <span className="min-w-[3rem] text-center">
            {page}/{totalPages}
          </span>
          <Button
            variant="outline"
            size="icon"
            className="h-7 w-7"
            disabled={page >= totalPages}
            onClick={() => onChange(page + 1)}
          >
            <ChevronRight className="h-3 w-3" />
          </Button>
        </div>
      )}

      <span>共 {total} 条</span>
    </div>
  );
}
