import './styles.css';
import { createApp } from './App';

const root = document.querySelector<HTMLDivElement>('#app');

if (!root) {
  throw new Error('Could not find app root.');
}

void createApp(root);
