"use client"

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from "react"
import { useIsomorphicLayoutEffect } from "./useIsomorphicLayoutEffect"

type Theme = 'dark' | 'light'

interface ThemeContextType {
    theme: Theme
    toggle: () => void
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined)

export function ThemeProvider({ children }: { children: React.ReactNode }) {
    const [theme, setTheme] = useState<Theme>('dark')
    const [hydrated, setHydrated] = useState(false)
    const themeRef = useRef<Theme>('dark')

    useIsomorphicLayoutEffect(() => {
        const initial: Theme = document.documentElement.classList.contains('light') ? 'light' : 'dark'
        themeRef.current = initial
        setTheme(initial)
        setHydrated(true)
    }, [])

    useEffect(() => {
        if (!hydrated) return
        themeRef.current = theme
        document.documentElement.classList.toggle('light', theme === 'light')
        const meta = document.querySelector('meta[name="theme-color"]')
        if (meta) {
            meta.setAttribute('content', theme === 'light' ? '#fbf7f0' : '#262522')
        }
    }, [theme, hydrated])

    const toggle = useCallback(() => {
        const next: Theme = themeRef.current === 'dark' ? 'light' : 'dark'
        themeRef.current = next
        setTheme(next)
        try {
            localStorage.setItem('theme', next)
        } catch {
            // Ignore storage quota/access errors in restricted contexts
        }
    }, [])

    return (
        <ThemeContext.Provider value={{ theme, toggle }}>
            {children}
        </ThemeContext.Provider>
    )
}

export function useTheme() {
    const context = useContext(ThemeContext)
    if (context === undefined) {
        throw new Error("useTheme must be used within a ThemeProvider")
    }
    return context
}
