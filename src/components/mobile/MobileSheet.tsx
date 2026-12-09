'use client';

import {
    createContext,
    useContext,
    useState,
    useCallback,
    useRef,
    useEffect,
    type ReactNode,
} from 'react';
import { modalDialogRef, MODAL_DIALOG_CLASS } from '@/lib/dialog';

const MobileSheetCloseContext = createContext<() => void>(() => {});

export function useMobileSheetClose(): () => void {
    return useContext(MobileSheetCloseContext);
}

interface MobileSheetProps {
    isOpen: boolean;
    onClose: () => void;
    ariaLabelledBy: string;
    accentColor?: string;
    maxHeightClass?: string;
    children: ReactNode;
}

function findScrollableAncestor(target: EventTarget | null, boundary: HTMLElement | null): HTMLElement | null {
    let el = target instanceof HTMLElement ? target : null;
    while (el && el !== boundary) {
        const style = window.getComputedStyle(el);
        const canScrollY = (style.overflowY === 'auto' || style.overflowY === 'scroll') && el.scrollHeight > el.clientHeight;
        if (canScrollY) return el;
        el = el.parentElement;
    }
    return null;
}

function MobileSheetDialog({
    onClose,
    ariaLabelledBy,
    accentColor,
    maxHeightClass = 'max-h-[88dvh]',
    children,
}: Omit<MobileSheetProps, 'isOpen'>) {
    const [isClosing, setIsClosing] = useState(false);
    const [dragY, setDragY] = useState(0);
    const [isDragging, setIsDragging] = useState(false);
    const [hasDragged, setHasDragged] = useState(false);
    const [isSwipeDismissing, setIsSwipeDismissing] = useState(false);

    const sheetRef = useRef<HTMLDivElement>(null);
    const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const dragStartRef = useRef<{
        y: number;
        time: number;
        active: boolean;
        onHandle: boolean;
        scrollEl: HTMLElement | null;
    } | null>(null);

    const cancelCloseTimer = useCallback(() => {
        if (closeTimerRef.current) {
            clearTimeout(closeTimerRef.current);
            closeTimerRef.current = null;
        }
    }, []);

    useEffect(() => cancelCloseTimer, [cancelCloseTimer]);

    useEffect(() => {
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = prevOverflow;
        };
    }, []);

    const requestClose = useCallback(() => {
        if (closeTimerRef.current) return;
        setIsDragging(false);
        setIsClosing(true);
        closeTimerRef.current = setTimeout(() => {
            closeTimerRef.current = null;
            setIsClosing(false);
            setIsSwipeDismissing(false);
            setHasDragged(false);
            setDragY(0);
            onClose();
        }, 220);
    }, [onClose]);

    const handleNativeClose = useCallback(() => {
        cancelCloseTimer();
        setIsClosing(false);
        setIsDragging(false);
        setHasDragged(false);
        setIsSwipeDismissing(false);
        setDragY(0);
        onClose();
    }, [cancelCloseTimer, onClose]);

    const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
        if (isClosing || e.touches.length !== 1) return;
        const touch = e.touches[0];
        const target = e.target as HTMLElement | null;
        const onHandle = Boolean(target?.closest('[data-sheet-handle]'));
        const scrollEl = onHandle ? null : findScrollableAncestor(target, sheetRef.current);

        dragStartRef.current = {
            y: touch.clientY,
            time: Date.now(),
            active: false,
            onHandle,
            scrollEl,
        };
    };

    const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
        const drag = dragStartRef.current;
        if (!drag || isClosing || e.touches.length !== 1) return;

        const deltaY = e.touches[0].clientY - drag.y;

        if (!drag.active) {
            if (drag.onHandle) {
                if (Math.abs(deltaY) < 4) return;
                drag.active = true;
                setHasDragged(true);
                setIsDragging(true);
            } else {
                // Only hijack vertical swipe when pulling down from the top of any inner scroll area.
                if (deltaY <= 8) return;
                if (drag.scrollEl && drag.scrollEl.scrollTop > 0) return;
                drag.active = true;
                setHasDragged(true);
                setIsDragging(true);
            }
        }

        if (deltaY >= 0) {
            setDragY(deltaY);
        } else if (drag.onHandle) {
            setDragY(-Math.pow(-deltaY, 0.62));
        } else {
            setDragY(0);
        }
    };

    const handleTouchEnd = () => {
        const drag = dragStartRef.current;
        dragStartRef.current = null;
        if (!drag || !drag.active) return;

        const elapsed = Math.max(1, Date.now() - drag.time);
        const velocity = dragY / elapsed;

        setIsDragging(false);
        if (dragY > 92 || (dragY > 36 && velocity > 0.45)) {
            setIsSwipeDismissing(true);
            requestClose();
        } else {
            setDragY(0);
        }
    };

    const backdropFactor = isDragging && dragY > 0 ? Math.max(0.18, 1 - dragY / 380) : 1;
    const sheetTransformStyle: React.CSSProperties | undefined = isSwipeDismissing
        ? {
            transform: 'translateY(100%)',
            transition: 'transform 0.22s cubic-bezier(0.4, 0, 1, 1)',
        }
        : isClosing
            ? undefined
            : isDragging
                ? {
                    transform: `translateY(${dragY}px)`,
                    transition: 'none',
                }
                : hasDragged
                    ? {
                        transform: 'translateY(0)',
                        transition: 'transform 0.34s cubic-bezier(0.22, 1, 0.36, 1)',
                    }
                    : undefined;

    return (
        <dialog
            ref={modalDialogRef}
            aria-labelledby={ariaLabelledBy}
            className={MODAL_DIALOG_CLASS}
            onCancel={(e) => {
                e.preventDefault();
                requestClose();
            }}
            onClose={(e) => {
                // Ignore stale queued close events after React Strict Mode ref cleanup + re-open.
                if (e.currentTarget.open) return;
                handleNativeClose();
            }}
        >
            <MobileSheetCloseContext.Provider value={requestClose}>
                <div className="fixed inset-0 z-50 flex items-end justify-center">
                    <div
                        className={`fixed inset-0 bg-black/50 backdrop-blur-[2px] ${
                            isClosing ? 'animate-fade-out' : 'animate-fade-in'
                        }`}
                        style={
                            isDragging
                                ? { opacity: backdropFactor, transition: 'none' }
                                : undefined
                        }
                        onClick={requestClose}
                        aria-hidden="true"
                    />

                    <div
                        ref={sheetRef}
                        onTouchStart={handleTouchStart}
                        onTouchMove={handleTouchMove}
                        onTouchEnd={handleTouchEnd}
                        onTouchCancel={handleTouchEnd}
                        className={`relative z-10 w-full ${maxHeightClass} flex flex-col bg-[var(--bg-primary)] border-t border-x border-[var(--border-primary)] rounded-t-[24px] shadow-[0_-16px_48px_rgba(0,0,0,0.45)] overflow-hidden will-change-transform ${
                            isClosing && !isSwipeDismissing
                                ? 'animate-sheet-exit'
                                : !hasDragged && !isClosing
                                    ? 'animate-sheet-enter'
                                    : ''
                        }`}
                        style={sheetTransformStyle}
                    >
                        <div
                            data-sheet-handle
                            className="pt-2.5 pb-1.5 flex justify-center shrink-0 touch-none cursor-grab active:cursor-grabbing"
                        >
                            <span
                                className={`h-1 rounded-full transition-[width,background-color] duration-200 ${
                                    isDragging ? 'w-12' : 'w-10'
                                }`}
                                style={{
                                    backgroundColor: accentColor
                                        ? `color-mix(in srgb, ${accentColor}, var(--border-secondary) ${isDragging ? '35%' : '55%'})`
                                        : 'var(--border-secondary)',
                                }}
                            />
                        </div>

                        {children}
                    </div>
                </div>
            </MobileSheetCloseContext.Provider>
        </dialog>
    );
}

export function MobileSheet({ isOpen, ...rest }: MobileSheetProps) {
    if (!isOpen) return null;
    return <MobileSheetDialog {...rest} />;
}
