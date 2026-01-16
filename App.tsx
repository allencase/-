import React, { useState, useRef, useEffect } from 'react';
import { CardState } from './types';

// Default Placeholder Image
const DEFAULT_BG = "https://picsum.photos/800/600";

// Handle types
type DragHandle = 'MOVE' | 'N' | 'S' | 'E' | 'W' | 'NE' | 'NW' | 'SE' | 'SW' | null;

const App: React.FC = () => {
  // State
  const [cardState, setCardState] = useState<CardState>({
    bgUrl: DEFAULT_BG,
    content: "親愛的朋友\n祝你擁有美好的一天！",
    textColor: "#ffffff",
    fontSize: 40,
    fontFamily: "Noto Sans TC",
    textX: 50,
    textY: 50,
    boxWidth: 60, // Start with 60% width
    boxHeight: 30, // Start with 30% height
  });

  // Interaction State
  const [activeHandle, setActiveHandle] = useState<DragHandle>(null);
  
  // Refs for tracking movement
  const dragStartRef = useRef<{ 
    mouseX: number; 
    mouseY: number; 
    state: CardState;
    containerW: number;
    containerH: number;
  } | null>(null);

  // DOM Refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const previewContainerRef = useRef<HTMLDivElement>(null);

  // Handle Input Changes
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setCardState(prev => ({ ...prev, [name]: value }));
  };

  // Handle File Upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setCardState(prev => ({ ...prev, bgUrl: reader.result as string }));
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // --- Drag & Resize Logic ---
  
  // Unified logic to start dragging (shared by mouse and touch)
  const startDrag = (clientX: number, clientY: number, handle: DragHandle) => {
    if (!previewContainerRef.current) return;
    
    const rect = previewContainerRef.current.getBoundingClientRect();

    setActiveHandle(handle);
    dragStartRef.current = {
      mouseX: clientX,
      mouseY: clientY,
      state: { ...cardState },
      containerW: rect.width,
      containerH: rect.height,
    };
  };

  const handleMouseDown = (e: React.MouseEvent, handle: DragHandle) => {
    e.preventDefault();
    e.stopPropagation();
    startDrag(e.clientX, e.clientY, handle);
  };

  const handleTouchStart = (e: React.TouchEvent, handle: DragHandle) => {
    e.stopPropagation();
    // Use the first touch point
    if (e.touches.length > 0) {
      const touch = e.touches[0];
      startDrag(touch.clientX, touch.clientY, handle);
    }
  };

  useEffect(() => {
    // Shared logic for calculating movement
    const handleGlobalMoveLogic = (clientX: number, clientY: number) => {
      if (!activeHandle || !dragStartRef.current) return;

      const { mouseX, mouseY, state, containerW, containerH } = dragStartRef.current;
      const deltaX = clientX - mouseX;
      const deltaY = clientY - mouseY;

      const deltaXPercent = (deltaX / containerW) * 100;
      const deltaYPercent = (deltaY / containerH) * 100;

      let newState = { ...state };

      // Helper: Clamp values
      const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

      if (activeHandle === 'MOVE') {
        newState.textX = clamp(state.textX + deltaXPercent, 0, 100);
        newState.textY = clamp(state.textY + deltaYPercent, 0, 100);
      } 
      else {
        // Resize Logic
        let widthChange = 0;
        let heightChange = 0;
        
        // Horizontal
        if (activeHandle.includes('E')) widthChange = deltaXPercent * 2;
        if (activeHandle.includes('W')) widthChange = -deltaXPercent * 2;
        
        // Vertical
        if (activeHandle.includes('S')) heightChange = deltaYPercent * 2;
        if (activeHandle.includes('N')) heightChange = -deltaYPercent * 2;

        const newWidth = clamp(state.boxWidth + widthChange, 10, 100);
        const newHeight = clamp(state.boxHeight + heightChange, 5, 100);

        // --- Logic: Corners = Scale (Font + Box), Sides = Resize Box Only ---
        const isCorner = ['NE', 'NW', 'SE', 'SW'].includes(activeHandle);

        if (isCorner) {
          // Scale Mode: Adjust Font Size proportionally to width change
          const scaleRatio = newWidth / state.boxWidth;
          newState.fontSize = clamp(state.fontSize * scaleRatio, 10, 300);
          newState.boxWidth = newWidth;
          newState.boxHeight = newHeight; 
        } else {
          // Side Mode: Adjust Box Dimensions only (Text reflows)
          if (widthChange !== 0) newState.boxWidth = newWidth;
          if (heightChange !== 0) newState.boxHeight = newHeight;
        }
      }

      setCardState(newState);
    };

    const handleGlobalMouseMove = (e: MouseEvent) => {
      handleGlobalMoveLogic(e.clientX, e.clientY);
    };

    const handleGlobalTouchMove = (e: TouchEvent) => {
      // Prevent scrolling while dragging
      if (e.cancelable) {
        e.preventDefault();
      }
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        handleGlobalMoveLogic(touch.clientX, touch.clientY);
      }
    };

    const handleGlobalUp = () => {
      setActiveHandle(null);
      dragStartRef.current = null;
    };

    if (activeHandle) {
      window.addEventListener('mousemove', handleGlobalMouseMove);
      window.addEventListener('mouseup', handleGlobalUp);
      // Add touch listeners
      window.addEventListener('touchmove', handleGlobalTouchMove, { passive: false });
      window.addEventListener('touchend', handleGlobalUp);
      window.addEventListener('touchcancel', handleGlobalUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove);
      window.removeEventListener('mouseup', handleGlobalUp);
      window.removeEventListener('touchmove', handleGlobalTouchMove);
      window.removeEventListener('touchend', handleGlobalUp);
      window.removeEventListener('touchcancel', handleGlobalUp);
    };
  }, [activeHandle]);


  // --- Helper: Wrap Text for Canvas ---
  const getWrappedLines = (ctx: CanvasRenderingContext2D, text: string, maxWidth: number) => {
    const lines: string[] = [];
    const paragraphs = text.split('\n');
    
    paragraphs.forEach(paragraph => {
      let currentLine = '';
      const chars = paragraph.split(''); // Split by char for better CJK handling
      
      for (let i = 0; i < chars.length; i++) {
        const char = chars[i];
        const testLine = currentLine + char;
        const metrics = ctx.measureText(testLine);
        
        if (metrics.width > maxWidth && currentLine !== '') {
          lines.push(currentLine);
          currentLine = char;
        } else {
          currentLine = testLine;
        }
      }
      lines.push(currentLine);
    });
    return lines;
  };

  // --- Canvas Drawing Logic ---
  const drawToCanvas = (): HTMLCanvasElement | null => {
    const canvas = canvasRef.current;
    const img = imageRef.current;
    if (!canvas || !img) return null;

    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;

    // Draw Background
    ctx.drawImage(img, 0, 0);

    // Setup Font
    const scaleFactor = canvas.width / 600;
    const pxFontSize = cardState.fontSize * scaleFactor;
    
    ctx.font = `bold ${pxFontSize}px ${cardState.fontFamily}`;
    ctx.fillStyle = cardState.textColor;
    ctx.textBaseline = 'top'; 
    
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = 4;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 2;

    // Calculate Box in Pixels
    const boxW_px = (cardState.boxWidth / 100) * canvas.width;
    const boxH_px = (cardState.boxHeight / 100) * canvas.height;
    const centerX_px = (cardState.textX / 100) * canvas.width;
    const centerY_px = (cardState.textY / 100) * canvas.height;
    
    // Top-Left of box
    const boxX_px = centerX_px - (boxW_px / 2);
    const boxY_px = centerY_px - (boxH_px / 2);

    // Get Wrapped Lines
    const lineHeight = pxFontSize * 1.4;
    const lines = getWrappedLines(ctx, cardState.content, boxW_px);
    
    // Calculate total text height to vertically center in the box
    const totalTextH = lines.length * lineHeight;
    const startY = boxY_px + (boxH_px - totalTextH) / 2;

    // Draw Lines
    lines.forEach((line, index) => {
      const lineY = startY + (index * lineHeight);
      // Center text horizontally within the box
      const metrics = ctx.measureText(line);
      const lineX = boxX_px + (boxW_px - metrics.width) / 2;
      
      ctx.fillText(line, lineX, lineY);
    });

    return canvas;
  };

  const handleDownload = () => {
    const canvas = drawToCanvas();
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `greeting-card-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleShare = async () => {
    const canvas = drawToCanvas();
    if (!canvas) return;

    canvas.toBlob(async (blob) => {
      if (!blob) {
        alert("無法準備分享圖片");
        return;
      }
      const file = new File([blob], "greeting-card.png", { type: "image/png" });
      const shareData = {
        files: [file],
        title: '賀卡大師',
        text: cardState.content,
      };
      if (navigator.canShare && navigator.canShare(shareData)) {
        try {
          await navigator.share(shareData);
        } catch (err) {
          if ((err as Error).name !== 'AbortError') {
            console.error("Share failed:", err);
            alert("分享失敗，請重試或改用下載功能。");
          }
        }
      } else {
        alert("您的瀏覽器不支援直接分享圖片，請使用下載按鈕保存圖片後再分享。");
      }
    }, 'image/png');
  };

  // Render Handle Helper
  const renderHandle = (type: DragHandle, cursor: string, posClass: string) => (
    <div
      onMouseDown={(e) => handleMouseDown(e, type)}
      onTouchStart={(e) => handleTouchStart(e, type)}
      className={`absolute w-3 h-3 md:w-4 md:h-4 bg-white border-2 border-indigo-600 rounded-full z-20 ${cursor} ${posClass} hover:scale-125 transition-transform shadow-sm touch-none`}
    />
  );

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-100">
      {/* --- Sidebar Controls --- */}
      <div className="w-full md:w-96 bg-white p-6 shadow-xl flex flex-col gap-6 overflow-y-auto h-auto md:h-screen z-10">
        <header className="mb-2">
          <h1 className="text-2xl font-bold text-indigo-600 flex items-center gap-2">
            <span>🎨</span> 賀卡大師
          </h1>
          <p className="text-sm text-slate-500 mt-1">簡單好用的個人化賀卡產生器</p>
        </header>

        {/* 1. Background Section */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wide">1. 背景設定</h2>
          <div className="space-y-3">
             <div>
                <label className="text-xs text-slate-500 block mb-1">圖片網址</label>
                <input
                  type="text"
                  name="bgUrl"
                  value={cardState.bgUrl}
                  onChange={handleInputChange}
                  onFocus={() => setCardState(prev => ({ ...prev, bgUrl: '' }))}
                  className="w-full p-2 bg-slate-700 text-white border border-slate-600 rounded text-sm focus:ring-2 focus:ring-indigo-500 outline-none placeholder-slate-400"
                  placeholder="https://..."
                />
             </div>
             
             <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-200"></div>
                <span className="flex-shrink-0 mx-2 text-xs text-slate-400">或</span>
                <div className="flex-grow border-t border-slate-200"></div>
             </div>

             <div>
                <label className="block w-full cursor-pointer bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-300 border-dashed rounded-lg p-3 text-center transition-colors">
                    <span className="text-sm flex items-center justify-center gap-2">
                       <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                         <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                       </svg>
                       上傳背景圖片
                    </span>
                    <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                </label>
             </div>
          </div>
        </section>

        {/* 2. Text Content Section */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wide">2. 內容設定</h2>
          <div>
             <div className="flex justify-between items-end mb-2">
               <label className="text-xs text-slate-500">文字內容</label>
               
               {/* Color Picker Box */}
               <div className="flex items-center gap-2" title="調整文字顏色">
                  <span className="text-xs text-slate-500">顏色</span>
                  <div className="relative w-6 h-6 rounded shadow-sm border border-slate-300 overflow-hidden cursor-pointer ring-1 ring-slate-200 hover:ring-indigo-400 transition-all">
                    <div 
                      className="w-full h-full absolute inset-0 z-0" 
                      style={{ backgroundColor: cardState.textColor }}
                    />
                    <input
                      type="color"
                      name="textColor"
                      value={cardState.textColor}
                      onChange={handleInputChange}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    />
                  </div>
               </div>
             </div>

            <textarea
              name="content"
              value={cardState.content}
              onChange={handleInputChange}
              rows={5}
              className="w-full p-2 bg-slate-700 text-white border border-slate-600 rounded text-sm focus:ring-2 focus:ring-indigo-500 outline-none placeholder-slate-400"
              placeholder="輸入您的賀詞..."
            />
          </div>
        </section>

        {/* 3. Guide Section */}
        <section className="space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 uppercase tracking-wide">3. 操作說明</h2>
          <p className="text-xs text-indigo-600 bg-indigo-50 p-3 rounded leading-relaxed border border-indigo-100">
            • <b>拖曳中間</b>：移動位置<br/>
            • <b>拖曳角落</b>：縮放大小 (調整字體)<br/>
            • <b>拖曳邊框</b>：調整寬高 (文字換行)
          </p>
        </section>

        {/* 4. Action */}
        <div className="mt-auto pt-6 border-t border-slate-100 grid grid-cols-2 gap-3">
           <button
            onClick={handleDownload}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-lg shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-0.5 flex items-center justify-center gap-2"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            下載
          </button>
          <button
            onClick={handleShare}
            className="bg-pink-600 hover:bg-pink-700 text-white font-bold py-3 px-4 rounded-lg shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-0.5 flex items-center justify-center gap-2"
          >
             <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
            分享
          </button>
        </div>
      </div>

      {/* --- Preview Area --- */}
      <div className="flex-1 bg-slate-200 p-4 md:p-8 flex items-center justify-center overflow-auto relative">
        <div className="relative shadow-2xl rounded-sm overflow-hidden bg-white max-w-full max-h-full select-none group/container">
           <img 
            ref={imageRef}
            src={cardState.bgUrl} 
            alt="background source" 
            className="hidden"
            crossOrigin="anonymous"
           />
           
           {/* Visual Preview Container */}
           <div 
             ref={previewContainerRef}
             className="relative cursor-default"
             style={{ 
               maxHeight: '85vh',
               maxWidth: '100%',
               display: 'inline-block' 
             }}
           >
              <img 
                src={cardState.bgUrl} 
                alt="Card Background" 
                className="block max-w-full max-h-[85vh] object-contain pointer-events-none"
                crossOrigin="anonymous"
              />

              {/* Bounding Box & Text Overlay */}
              <div 
                className={`absolute flex items-center justify-center group/box touch-none
                  ${activeHandle === 'MOVE' ? 'cursor-grabbing' : 'cursor-move'}`}
                style={{
                  left: `${cardState.textX}%`,
                  top: `${cardState.textY}%`,
                  width: `${cardState.boxWidth}%`,
                  height: `${cardState.boxHeight}%`,
                  transform: 'translate(-50%, -50%)',
                  color: cardState.textColor,
                  fontFamily: cardState.fontFamily,
                }}
                onMouseDown={(e) => handleMouseDown(e, 'MOVE')}
                onTouchStart={(e) => handleTouchStart(e, 'MOVE')}
              >
                {/* Dashed Border (Visible on hover or dragging) */}
                <div className="absolute inset-0 border-2 border-dashed border-indigo-400 opacity-60 group-hover/box:opacity-100 pointer-events-none rounded-sm"></div>

                {/* Handles */}
                {renderHandle('NW', 'cursor-nwse-resize', '-top-1.5 -left-1.5')}
                {renderHandle('N',  'cursor-ns-resize',   '-top-1.5 left-1/2 -translate-x-1/2')}
                {renderHandle('NE', 'cursor-nesw-resize', '-top-1.5 -right-1.5')}
                {renderHandle('E',  'cursor-ew-resize',   'top-1/2 -right-1.5 -translate-y-1/2')}
                {renderHandle('SE', 'cursor-nwse-resize', '-bottom-1.5 -right-1.5')}
                {renderHandle('S',  'cursor-ns-resize',   '-bottom-1.5 left-1/2 -translate-x-1/2')}
                {renderHandle('SW', 'cursor-nesw-resize', '-bottom-1.5 -left-1.5')}
                {renderHandle('W',  'cursor-ew-resize',   'top-1/2 -left-1.5 -translate-y-1/2')}

                {/* Text Content */}
                <div 
                  className="w-full h-full overflow-hidden flex items-center justify-center pointer-events-none"
                >
                   {/* 
                     We construct a separate style for the text inner to allow wrapping.
                   */}
                   <div style={{
                     fontSize: `max(12px, ${cardState.fontSize * (previewContainerRef.current?.getBoundingClientRect().width || 600) / 600}px)`,
                     lineHeight: 1.4,
                     textAlign: 'center',
                     textShadow: '2px 2px 4px rgba(0,0,0,0.6)',
                     whiteSpace: 'pre-wrap',
                     wordBreak: 'break-word',
                     width: '100%'
                   }}>
                     {cardState.content}
                   </div>
                </div>
              </div>
           </div>
        </div>

        {/* Hidden Canvas for Export Generation */}
        <canvas ref={canvasRef} className="hidden"></canvas>
      </div>
    </div>
  );
};

export default App;