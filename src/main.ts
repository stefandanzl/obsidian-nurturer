import { App, Plugin } from 'obsidian';

export default class NurturerPlugin extends Plugin {
  async onload() {
    console.log('NurturerPlugin loaded');
  }

  async onunload() {
    console.log('NurturerPlugin unloaded');
  }
}