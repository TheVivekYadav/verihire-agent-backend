'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

const COLORS = [
  { hex: '#4F46E5', name: 'Indigo' },
  { hex: '#000000', name: 'Black' },
  { hex: '#EF4444', name: 'Red' },
  { hex: '#10B981', name: 'Green' },
  { hex: '#F59E0B', name: 'Amber' },
];

export function Whiteboard({ className }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [color, setColor] = useState(COLORS[0].hex);
  const [lineWidth, setLineWidth] = useState(2);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;

    // Fill with white background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);

  const getCanvasPoint = (
    canvas: HTMLCanvasElement,
    clientX: number,
    clientY: number
  ): { x: number; y: number } => {
    const rect = canvas.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const drawAt = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx || !canvas) return;

    const { x, y } = getCanvasPoint(canvas, clientX, clientY);

    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.strokeStyle = color;

    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDrawing(true);
    drawAt(e.clientX, e.clientY);
  };

  const stopDrawing = () => {
    setIsDrawing(false);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx) {
      ctx.beginPath();
    }
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    drawAt(e.clientX, e.clientY);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const touch = e.touches[0];
    if (!touch) return;
    setIsDrawing(true);
    drawAt(touch.clientX, touch.clientY);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (!isDrawing) return;
    const touch = e.touches[0];
    if (!touch) return;
    drawAt(touch.clientX, touch.clientY);
  };

  const handleTouchEnd = () => {
    stopDrawing();
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!ctx || !canvas) return;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  };

  return (
    <div
      className={cn(
        'border-input bg-background flex h-full flex-col overflow-hidden rounded-lg border',
        className
      )}
    >
      {/* Header */}
      <div className="border-input flex items-center justify-between border-b px-4 py-2">
        <h3 className="text-foreground font-mono text-sm font-semibold">Whiteboard</h3>
        <div className="flex items-center gap-2">
          <div role="group" aria-label="Pen color" className="flex gap-1">
            {COLORS.map(({ hex, name }) => (
              <button
                key={hex}
                onClick={() => setColor(hex)}
                aria-label={`${name} pen`}
                aria-pressed={color === hex}
                className={cn(
                  'h-6 w-6 rounded-full border-2 transition-all',
                  color === hex ? 'border-foreground scale-110' : 'border-transparent'
                )}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          <select
            value={lineWidth}
            aria-label="Pen size"
            onChange={(e) => setLineWidth(Number(e.target.value))}
            className="border-input bg-muted rounded-md border px-2 py-1 font-mono text-xs focus:outline-none"
          >
            <option value="1">Thin</option>
            <option value="2">Normal</option>
            <option value="4">Thick</option>
            <option value="8">Bold</option>
          </select>
          <button
            onClick={clearCanvas}
            aria-label="Clear whiteboard"
            className="bg-destructive/10 text-destructive hover:bg-destructive/20 rounded-md px-3 py-1 text-xs font-semibold"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div className="flex-1 bg-white p-2">
        <canvas
          ref={canvasRef}
          onMouseDown={startDrawing}
          onMouseUp={stopDrawing}
          onMouseMove={draw}
          onMouseLeave={stopDrawing}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          aria-label="Drawing canvas"
          role="img"
          className="border-input/30 h-full w-full cursor-crosshair rounded border"
        />
      </div>
    </div>
  );
}
