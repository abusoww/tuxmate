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
import { createPortal } from 'react-dom';
import { modalDialogRef, markDialogClosing, useBodyScrollLock, MODAL_DIALOG_CLASS } from '@/lib/dialog';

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

function hasHorizontalScrollableAncestor(target: EventTarget | null, boundary: HTMLElement | null): boolean {
    let el = target instanceof HTMLElement ? target : null;
    while (el && el !== boundary) {
        const style = window.getComputedStyle(el);
        const canScrollX = (style.overflowX === 'auto' || style.overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 1;
        if (canScrollX) return true;
        el = el.parentElement;
    }
    return false;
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

    const dialogElRef = useRef<HTMLDialogElement | null>(null);
    const sheetRef = useRef<HTMLDivElement>(null);
    const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const dragStartRef = useRef<{
        x: number;
        y: number;
        lastY: number;
        lastTime: number;
        recentVelocity: number;
        time: number;
        active: boolean;
        lockedAxis: 'x' | 'y' | null;
        onHandle: boolean;
        inHorizontalScroll: boolean;
        scrollEl: HTMLElement | null;
    } | null>(null);

    const attachDialogRef = useCallback((el: HTMLDialogElement | null) => {
        dialogElRef.current = el;
        return modalDialogRef(el);
    }, []);

    const cancelCloseTimer = useCallback(() => {
        if (closeTimerRef.current) {
            clearTimeout(closeTimerRef.current);
            closeTimerRef.current = null;
        }
    }, []);

    useEffect(() => cancelCloseTimer, [cancelCloseTimer]);

    useBodyScrollLock(true);

    const requestClose = useCallback(() => {
        if (closeTimerRef.current) return;
        markDialogClosing(dialogElRef.current);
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
        if (!onHandle && scrollEl && scrollEl.scrollTop > 0) {
            dragStartRef.current = null;
            return;
        }
        const inHorizontalScroll = onHandle ? false : hasHorizontalScrollableAncestor(target, sheetRef.current);

        const now = Date.now();
        dragStartRef.current = {
            x: touch.clientX,
            y: touch.clientY,
            lastY: touch.clientY,
            lastTime: now,
            recentVelocity: 0,
            time: now,
            active: false,
            lockedAxis: null,
            onHandle,
            inHorizontalScroll,
            scrollEl,
        };
    };

    const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
        const drag = dragStartRef.current;
        if (!drag || isClosing || e.touches.length !== 1) return;

        const deltaX = e.touches[0].clientX - drag.x;
        const deltaY = e.touches[0].clientY - drag.y;

        if (!drag.active) {
            if (drag.lockedAxis === 'x') return;

            if (drag.onHandle) {
                if (Math.abs(deltaY) < 4) return;
                drag.lockedAxis = 'y';
                drag.active = true;
                setHasDragged(true);
                setIsDragging(true);
            } else {
                // Never hijack horizontal scrolling (e.g. long code/script blocks) into a vertical sheet dismiss.
                if (Math.abs(deltaX) > 6 && Math.abs(deltaX) >= Math.abs(deltaY)) {
                    drag.lockedAxis = 'x';
                    return;
                }
                if (drag.inHorizontalScroll && Math.abs(deltaX) > Math.abs(deltaY) * 0.75) {
                    drag.lockedAxis = 'x';
                    return;
                }
                // Once the user scrolls down into sheet content, lock out swipe-dismiss for the rest of this touch.
                if (deltaY < -8) {
                    drag.lockedAxis = 'x';
                    return;
                }
                if (deltaY <= 8) return;
                if (drag.scrollEl && drag.scrollEl.scrollTop > 0) return;
                drag.lockedAxis = 'y';
                drag.active = true;
                setHasDragged(true);
                setIsDragging(true);
            }
        }

        const now = Date.now();
        const dt = now - drag.lastTime;
        if (dt > 0) {
            drag.recentVelocity = (e.touches[0].clientY - drag.lastY) / dt;
            drag.lastY = e.touches[0].clientY;
            drag.lastTime = now;
        }

        if (deltaY >= 0) {
            setDragY(deltaY);
        } else if (drag.onHandle) {
            // Progressive rubber-band resistance when pulling upward past the sheet's resting top.
            const overshoot = -deltaY;
            setDragY(-(overshoot * 220 * 0.45) / (220 + 0.45 * overshoot));
        } else {
            setDragY(0);
        }
    };

    const handleTouchEnd = () => {
        const drag = dragStartRef.current;
        dragStartRef.current = null;
        if (!drag || !drag.active) return;

        const now = Date.now();
        const elapsed = Math.max(1, now - drag.time);
        const avgVelocity = dragY / elapsed;
        const freshRecentVelocity = now - drag.lastTime < 100 ? drag.recentVelocity : 0;
        const velocity = Math.max(avgVelocity, freshRecentVelocity);

        setIsDragging(false);
        if (dragY > 92 || (dragY > 32 && velocity > 0.42)) {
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
            transition: 'transform 200ms var(--ease-out)',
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
                        transition: 'transform 300ms var(--ease-drawer)',
                    }
                    : undefined;

    const dialog = (
        <dialog
            ref={attachDialogRef}
            data-closing={isClosing ? 'true' : undefined}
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
                            isClosing && !isSwipeDismissing
                                ? 'animate-fade-out'
                                : !hasDragged && !isClosing
                                    ? 'animate-fade-in'
                                    : ''
                        }`}
                        style={
                            isSwipeDismissing
                                ? { opacity: 0, transition: 'opacity 190ms var(--ease-out)' }
                                : isDragging
                                    ? { opacity: backdropFactor, transition: 'none' }
                                    : hasDragged && !isClosing
                                        ? { opacity: 1, transition: 'opacity 240ms var(--ease-out)' }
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

    if (typeof document === 'undefined') return null;
    return createPortal(dialog, document.body);
}

export function MobileSheet({ isOpen, ...rest }: MobileSheetProps) {
    if (!isOpen) return null;
    return <MobileSheetDialog {...rest} />;
}
