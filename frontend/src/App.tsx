import styles from './App.module.css'

function App() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>Bupa Australia Coding Challenge</p>
        <h1>Book owners</h1>
        <p className={styles.description}>Explore books grouped by their owners&apos; age.</p>
      </header>
    </main>
  )
}

export default App
