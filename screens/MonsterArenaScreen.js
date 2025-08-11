import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Alert,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import MonsterDataService from '../services/MonsterDataService';

const MonsterArenaScreen = ({ navigation }) => {
  const [areasData, setAreasData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalCaptured: 0,
    totalRequired: 0,
    completedAreas: 0,
    totalAreas: 0,
    completionPercentage: 0
  });

  // Load data when component mounts
  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [areas, overallStats] = await Promise.all([
        MonsterDataService.getAreasWithProgress(),
        MonsterDataService.getOverallStats()
      ]);
      
      setAreasData(areas);
      setStats(overallStats);
    } catch (error) {
      console.error('Error loading data:', error);
      Alert.alert('Error', 'Failed to load monster data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const updateMonsterCount = async (monsterId, increment) => {
    try {
      // Find current count
      let currentCount = 0;
      let maxCount = 10; // default
      
      for (const area of areasData) {
        const monster = area.monsters.find(m => m.id === monsterId);
        if (monster) {
          currentCount = monster.captured;
          maxCount = area.requiredCaptures;
          break;
        }
      }

      const newCount = Math.max(0, Math.min(maxCount, currentCount + increment));
      
      // Update in service
      await MonsterDataService.updateMonsterCapture(monsterId, newCount);
      
      // Reload data to update UI
      await loadData();
      
    } catch (error) {
      console.error('Error updating monster count:', error);
      Alert.alert('Error', 'Failed to update capture count. Please try again.');
    }
  };

  const toggleAreaExpansion = (areaId) => {
    setAreasData(prevData => {
      return prevData.map(area => ({
        ...area,
        expanded: area.id === areaId ? !area.expanded : area.expanded
      }));
    });
  };

  const getAreaProgress = (area) => {
    const totalRequired = area.monsters.length * area.requiredCaptures;
    const totalCaptured = area.monsters.reduce((sum, monster) => sum + monster.captured, 0);
    return { captured: totalCaptured, total: totalRequired };
  };

  const showMonsterDetails = (monster, areaName) => {
    const dropsList = [
      ...monster.drops.common.map(drop => `${drop.item} x${drop.quantity} (${drop.rate})`),
      ...monster.drops.rare.map(drop => `${drop.item} x${drop.quantity} (${drop.rate})`)
    ];
    
    const stealsList = monster.steal ? [
      ...(monster.steal.common || []).map(steal => `${steal.item} x${steal.quantity} (${steal.rate})`),
      ...(monster.steal.rare || []).map(steal => `${steal.item} x${steal.quantity} (${steal.rate})`)
    ] : [];

    const locations = monster.locations.join(', ');
    
    let message = `📍 Ubicaciones: ${locations}\n\n`;
    message += `💰 Soborno: ${monster.bribe.cost.toLocaleString()} Gil → ${monster.bribe.item} x${monster.bribe.quantity}\n\n`;
    
    if (dropsList.length > 0) {
      message += `🎁 Objetos que suelta:\n${dropsList.join('\n')}\n\n`;
    }
    
    if (stealsList.length > 0) {
      message += `👤 Objetos que se pueden robar:\n${stealsList.join('\n')}`;
    }

    Alert.alert(`${monster.name} - ${areaName}`, message, [{ text: "OK" }]);
  };

  const MonsterRow = ({ monster, area }) => (
    <TouchableOpacity
      style={styles.monsterRow}
      onLongPress={() => showMonsterDetails(monster, area.name)}
    >
      <View style={styles.monsterInfo}>
        <Text style={styles.monsterName}>{monster.name}</Text>
        <Text style={styles.monsterProgress}>
          Capturados: {monster.captured}/{area.requiredCaptures}
        </Text>
        <View style={styles.bribeInfo}>
          <Ionicons name="cash-outline" size={12} color={colors.gold} />
          <Text style={styles.bribeText}>
            {monster.bribe.cost.toLocaleString()} Gil → {monster.bribe.item} x{monster.bribe.quantity}
          </Text>
        </View>
        {monster.locations && monster.locations.length > 0 && (
          <View style={styles.locationInfo}>
            <Ionicons name="location-outline" size={10} color={colors.lightBlue} />
            <Text style={styles.locationText}>
              {monster.locations[0]}{monster.locations.length > 1 ? ` +${monster.locations.length - 1} más` : ''}
            </Text>
          </View>
        )}
      </View>
      
      <View style={styles.monsterControls}>
        <TouchableOpacity
          style={[styles.controlButton, styles.decrementButton]}
          onPress={() => updateMonsterCount(monster.id, -1)}
          disabled={monster.captured <= 0}
        >
          <Ionicons name="remove" size={16} color="white" />
        </TouchableOpacity>
        
        <View style={styles.countContainer}>
          <Text style={styles.countText}>{monster.captured}</Text>
        </View>
        
        <TouchableOpacity
          style={[styles.controlButton, styles.incrementButton]}
          onPress={() => updateMonsterCount(monster.id, 1)}
          disabled={monster.captured >= area.requiredCaptures}
        >
          <Ionicons name="add" size={16} color="white" />
        </TouchableOpacity>
      </View>
      
      {monster.completed && (
        <View style={styles.completedBadge}>
          <Ionicons name="checkmark-circle" size={20} color={colors.successGreen} />
        </View>
      )}
    </TouchableOpacity>
  );

  const AreaCard = ({ area }) => {
    const progress = getAreaProgress(area);
    const progressPercentage = (progress.captured / progress.total) * 100;

    return (
      <View style={[styles.areaCard, area.areaCompleted && styles.completedAreaCard]}>
        <TouchableOpacity
          style={styles.areaHeader}
          onPress={() => toggleAreaExpansion(area.id)}
        >
          <View style={styles.areaHeaderLeft}>
            <Text style={[styles.areaTitle, area.areaCompleted && styles.completedText]}>
              {area.name}
            </Text>
            <View style={styles.areaRewardContainer}>
              <Ionicons name="trophy-outline" size={16} color={colors.gold} />
              <Text style={styles.areaReward}>
                Recompensa: {area.areaReward.item} x{area.areaReward.quantity}
              </Text>
            </View>
            <Text style={styles.areaProgress}>
              {progress.captured}/{progress.total} capturas completadas
            </Text>
          </View>
          
          <View style={styles.areaHeaderRight}>
            {area.areaCompleted && (
              <Ionicons name="trophy" size={24} color={colors.gold} style={styles.trophyIcon} />
            )}
            <Ionicons 
              name={area.expanded ? "chevron-up" : "chevron-down"} 
              size={24} 
              color={colors.lightBlue} 
            />
          </View>
        </TouchableOpacity>

        {/* Progress Bar */}
        <View style={styles.progressBarContainer}>
          <View style={styles.progressBarBackground}>
            <View 
              style={[styles.progressBarFill, { width: `${progressPercentage}%` }]} 
            />
          </View>
          <Text style={styles.progressPercentage}>{Math.round(progressPercentage)}%</Text>
        </View>

        {area.expanded && (
          <View style={styles.areaContent}>
            {/* Monster List */}
            <View style={styles.monstersContainer}>
              <Text style={styles.sectionTitle}>
                Monstruos a Capturar ({area.requiredCaptures} cada uno):
              </Text>
              {area.monsters.map((monster, index) => (
                <MonsterRow
                  key={monster.id}
                  monster={monster}
                  area={area}
                />
              ))}
              
              <View style={styles.helpText}>
                <Text style={styles.helpTextContent}>
                  💡 Mantén presionado cualquier monstruo para ver detalles completos (ubicaciones, objetos, etc.)
                </Text>
              </View>
            </View>
            
            {/* Area Completion Reward */}
            {area.areaCompleted && (
              <View style={styles.completionRewardContainer}>
                <View style={styles.completionHeader}>
                  <Ionicons name="trophy" size={20} color={colors.gold} />
                  <Text style={styles.completionTitle}>¡Área Completada!</Text>
                </View>
                <Text style={styles.completionText}>
                  Ve al Monster Arena para recibir: {area.areaReward.item} x{area.areaReward.quantity}
                </Text>
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.loadingContainer]}>
        <StatusBar barStyle="light-content" backgroundColor={colors.darkBlue} />
        <ActivityIndicator size="large" color={colors.gold} />
        <Text style={styles.loadingText}>Cargando datos del Monster Arena...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={colors.darkBlue} />
      
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <TouchableOpacity 
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Ionicons name="arrow-back" size={24} color={colors.gold} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Monster Arena</Text>
          <TouchableOpacity 
            style={styles.infoButton}
            onPress={() => Alert.alert(
              'Monster Arena',
              'Captura monstruos para desbloquear recompensas.\n\n💡 Mantén presionado cualquier monstruo para ver información detallada.\n\n🔄 Los datos se guardan automáticamente.'
            )}
          >
            <Ionicons name="information-circle-outline" size={24} color={colors.gold} />
          </TouchableOpacity>
        </View>
        
        <View style={styles.statsContainer}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{stats.completedAreas}/{stats.totalAreas}</Text>
            <Text style={styles.statLabel}>Áreas Completadas</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{stats.totalCaptured}</Text>
            <Text style={styles.statLabel}>Total Capturados</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{stats.completionPercentage}%</Text>
            <Text style={styles.statLabel}>Progreso</Text>
          </View>
        </View>
      </View>

      {/* Areas List */}
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        <View style={styles.instructionsContainer}>
          <Text style={styles.instructionsText}>
            💡 Toca las áreas para expandir. Usa +/- para contar capturas. Los datos se guardan automáticamente.
          </Text>
        </View>

        {areasData.map(area => (
          <AreaCard key={area.id} area={area} />
        ))}
        
        <View style={styles.bottomPadding} />
      </ScrollView>
    </View>
  );
};

const colors = {
  darkBlue: '#1a237e',
  gold: '#ffd700',
  lightBlue: '#64b5f6',
  cardBackground: '#283593',
  accent: '#3949ab',
  white: '#ffffff',
  successGreen: '#4caf50',
  warningOrange: '#ff9800',
  errorRed: '#f44336',
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.darkBlue,
  },
  loadingContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: colors.lightBlue,
    fontSize: 16,
    marginTop: 16,
  },
  header: {
    backgroundColor: colors.cardBackground,
    paddingTop: 50,
    paddingBottom: 20,
    paddingHorizontal: 16,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.gold,
  },
  infoButton: {
    padding: 4,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.gold,
  },
  statLabel: {
    fontSize: 12,
    color: colors.lightBlue,
    textAlign: 'center',
  },
  scrollView: {
    flex: 1,
  },
  instructionsContainer: {
    backgroundColor: colors.accent,
    margin: 16,
    padding: 12,
    borderRadius: 8,
  },
  instructionsText: {
    fontSize: 14,
    color: colors.white,
    textAlign: 'center',
  },
  areaCard: {
    backgroundColor: colors.cardBackground,
    margin: 16,
    borderRadius: 12,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  completedAreaCard: {
    borderWidth: 2,
    borderColor: colors.successGreen,
  },
  areaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    paddingBottom: 8,
  },
  areaHeaderLeft: {
    flex: 1,
  },
  areaHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  areaTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.gold,
    marginBottom: 6,
  },
  completedText: {
    color: colors.successGreen,
  },
  areaRewardContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  areaReward: {
    fontSize: 14,
    color: colors.lightBlue,
    marginLeft: 6,
    fontStyle: 'italic',
  },
  areaProgress: {
    fontSize: 12,
    color: colors.lightBlue,
  },
  trophyIcon: {
    marginRight: 8,
  },
  progressBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  progressBarBackground: {
    flex: 1,
    height: 6,
    backgroundColor: colors.darkBlue,
    borderRadius: 3,
    overflow: 'hidden',
    marginRight: 12,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: colors.successGreen,
    borderRadius: 3,
  },
  progressPercentage: {
    fontSize: 12,
    color: colors.lightBlue,
    minWidth: 35,
    textAlign: 'right',
  },
  areaContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.gold,
    marginBottom: 12,
  },
  monstersContainer: {
    marginBottom: 16,
  },
  monsterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: colors.accent,
    borderRadius: 8,
    marginBottom: 8,
  },
  monsterInfo: {
    flex: 1,
  },
  monsterName: {
    fontSize: 16,
    color: colors.white,
    fontWeight: '500',
    marginBottom: 2,
  },
  monsterProgress: {
    fontSize: 12,
    color: colors.lightBlue,
    marginBottom: 4,
  },
  bribeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  bribeText: {
    fontSize: 11,
    color: colors.gold,
    marginLeft: 4,
    fontStyle: 'italic',
  },
  locationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationText: {
    fontSize: 10,
    color: colors.lightBlue,
    marginLeft: 4,
    fontStyle: 'italic',
  },
  monsterControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  controlButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  decrementButton: {
    backgroundColor: colors.errorRed,
  },
  incrementButton: {
    backgroundColor: colors.successGreen,
  },
  countContainer: {
    minWidth: 40,
    alignItems: 'center',
    marginHorizontal: 8,
  },
  countText: {
    fontSize: 16,
    color: colors.white,
    fontWeight: 'bold',
  },
  completedBadge: {
    marginLeft: 8,
  },
  helpText: {
    backgroundColor: colors.darkBlue,
    borderRadius: 6,
    padding: 8,
    marginTop: 8,
  },
  helpTextContent: {
    fontSize: 12,
    color: colors.lightBlue,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  completionRewardContainer: {
    backgroundColor: colors.successGreen,
    borderRadius: 8,
    padding: 12,
    marginTop: 8,
  },
  completionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  completionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: colors.white,
    marginLeft: 8,
  },
  completionText: {
    fontSize: 14,
    color: colors.white,
  },
  bottomPadding: {
    height: 20,
  },
});

export default MonsterArenaScreen;