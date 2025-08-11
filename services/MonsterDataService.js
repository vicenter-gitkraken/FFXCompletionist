import AsyncStorage from '@react-native-async-storage/async-storage';
import monsterArenaData from '../data/monsterArenaData.json';

class MonsterDataService {
  constructor() {
    this.STORAGE_KEY = '@ffx_monster_progress';
    this.data = monsterArenaData;
  }

  // Get all areas with current progress
  async getAreasWithProgress() {
    try {
      const progress = await this.getProgress();
      
      return this.data.areas.map(area => ({
        ...area,
        monsters: area.monsters.map(monster => ({
          ...monster,
          captured: progress[monster.id] || 0,
          completed: (progress[monster.id] || 0) >= area.requiredCaptures
        })),
        areaCompleted: area.monsters.every(monster => 
          (progress[monster.id] || 0) >= area.requiredCaptures
        ),
        expanded: false
      }));
    } catch (error) {
      console.error('Error loading monster progress:', error);
      return this.getDefaultAreas();
    }
  }

  // Get default areas without progress
  getDefaultAreas() {
    return this.data.areas.map(area => ({
      ...area,
      monsters: area.monsters.map(monster => ({
        ...monster,
        captured: 0,
        completed: false
      })),
      areaCompleted: false,
      expanded: false
    }));
  }

  // Get current progress from storage
  async getProgress() {
    try {
      const progressString = await AsyncStorage.getItem(this.STORAGE_KEY);
      return progressString ? JSON.parse(progressString) : {};
    } catch (error) {
      console.error('Error reading progress:', error);
      return {};
    }
  }

  // Update monster capture count
  async updateMonsterCapture(monsterId, newCount) {
    try {
      const progress = await this.getProgress();
      progress[monsterId] = Math.max(0, newCount);
      
      await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(progress));
      return progress;
    } catch (error) {
      console.error('Error updating monster capture:', error);
      throw error;
    }
  }

  // Get monster by ID
  getMonsterById(monsterId) {
    for (const area of this.data.areas) {
      const monster = area.monsters.find(m => m.id === monsterId);
      if (monster) {
        return { ...monster, areaName: area.name };
      }
    }
    return null;
  }

  // Get area by ID
  getAreaById(areaId) {
    return this.data.areas.find(area => area.id === areaId);
  }

  // Get all monsters that drop a specific item
  getMonstersByDrop(itemName) {
    const monsters = [];
    
    this.data.areas.forEach(area => {
      area.monsters.forEach(monster => {
        const hasItemDrop = [
          ...monster.drops.common,
          ...monster.drops.rare,
          ...(monster.steal?.common || []),
          ...(monster.steal?.rare || [])
        ].some(drop => drop.item.toLowerCase().includes(itemName.toLowerCase()));
        
        if (hasItemDrop) {
          monsters.push({
            ...monster,
            areaName: area.name
          });
        }
      });
    });
    
    return monsters;
  }

  // Get all monsters that can be bribed for a specific item
  getMonstersByBribeItem(itemName) {
    const monsters = [];
    
    this.data.areas.forEach(area => {
      area.monsters.forEach(monster => {
        if (monster.bribe.item.toLowerCase().includes(itemName.toLowerCase())) {
          monsters.push({
            ...monster,
            areaName: area.name
          });
        }
      });
    });
    
    return monsters;
  }

  // Get overall progress statistics
  async getOverallStats() {
    try {
      const progress = await this.getProgress();
      
      let totalCaptured = 0;
      let totalRequired = 0;
      let completedAreas = 0;
      
      this.data.areas.forEach(area => {
        let areaCompleted = true;
        
        area.monsters.forEach(monster => {
          const captured = progress[monster.id] || 0;
          totalCaptured += captured;
          totalRequired += area.requiredCaptures;
          
          if (captured < area.requiredCaptures) {
            areaCompleted = false;
          }
        });
        
        if (areaCompleted) {
          completedAreas++;
        }
      });
      
      return {
        totalCaptured,
        totalRequired,
        completedAreas,
        totalAreas: this.data.areas.length,
        completionPercentage: Math.round((totalCaptured / totalRequired) * 100)
      };
    } catch (error) {
      console.error('Error calculating stats:', error);
      return {
        totalCaptured: 0,
        totalRequired: 0,
        completedAreas: 0,
        totalAreas: this.data.areas.length,
        completionPercentage: 0
      };
    }
  }

  // Export progress data
  async exportProgress() {
    try {
      const progress = await this.getProgress();
      const stats = await this.getOverallStats();
      
      return {
        exportDate: new Date().toISOString(),
        progress,
        stats,
        version: "1.0"
      };
    } catch (error) {
      console.error('Error exporting progress:', error);
      throw error;
    }
  }

  // Import progress data
  async importProgress(importData) {
    try {
      if (importData.progress) {
        await AsyncStorage.setItem(this.STORAGE_KEY, JSON.stringify(importData.progress));
        return true;
      }
      return false;
    } catch (error) {
      console.error('Error importing progress:', error);
      throw error;
    }
  }

  // Reset all progress
  async resetProgress() {
    try {
      await AsyncStorage.removeItem(this.STORAGE_KEY);
      return true;
    } catch (error) {
      console.error('Error resetting progress:', error);
      throw error;
    }
  }

  // Get creation unlocks (Arena creatures you can fight)
  getCreationUnlocks() {
    return this.data.creationUnlocks || [];
  }

  // Get arena creations (Superbosses)
  getArenaCreations() {
    return this.data.arenaCreations || [];
  }
}

// Export singleton instance
export default new MonsterDataService();