'use client';

import { ChatPanel } from './components/ChatPanel';
import { GlobalSidebar } from './components/GlobalSidebar';
import { FileUploader } from './components/FileUploader';
import { DbConnector } from './components/DbConnector';
import styles from './page.module.css';

export default function Home() {
  return (
    <main className={styles.appShell}>
      {/* Row 1: Fixed Navbar */}
      <header className={styles.navbar}>
        <div className={styles.controls}>
          <div className={styles.controlGroup}>
            <FileUploader />
            <div className={styles.divider} />
            <DbConnector />
          </div>
        </div>
      </header>

      {/* Row 2: Main Content Grid (Sidebar | Chat Area) */}
      <div className={styles.mainGrid}>

        {/* Column 1: Sidebar */}
        <div className={styles.sidebarWrapper}>
          <GlobalSidebar />
        </div>

        {/* Column 2: Chat Area (Full width) */}
        <div className={styles.chatWrapper}>
          <ChatPanel />
        </div>
      </div>

      {/* Ambient Background Effects */}
      <div className={styles.ambientGlow} />
    </main>
  );
}
