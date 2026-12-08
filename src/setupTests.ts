import '@testing-library/jest-dom/vitest'
import { vi } from 'vitest'

// Mock the window.api object for React component tests
window.api = {
    // Folders
    getFolders: vi.fn(),
    addFolder: vi.fn(),
    deleteFolder: vi.fn(),
    updateFeedFolder: vi.fn(),
    showFolderContextMenu: vi.fn(),

    // Feeds & Items
    getFeeds: vi.fn(),
    getItems: vi.fn(),
    addFeed: vi.fn(),
    deleteFeed: vi.fn(),
    markAsRead: vi.fn(),
    markFeedAsRead: vi.fn(),
    showFeedContextMenu: vi.fn(),
    showItemContextMenu: vi.fn(),
    refreshFeeds: vi.fn(),
    openExternal: vi.fn(),
}
