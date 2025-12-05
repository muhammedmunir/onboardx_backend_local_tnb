const express = require('express');
const router = express.Router();
const Team = require('../models/Team');
const Office = require('../models/Office');

// Helper function untuk get team dengan office details
async function getTeamWithOffice(team) {
  const teamObj = team.toObject ? team.toObject() : team;
  
  if (teamObj.work_place) {
    try {
      const office = await Office.findById(teamObj.work_place);
      if (office) {
        teamObj.office_details = office;
      }
    } catch (err) {
      console.log('Error fetching office details:', err);
    }
  }
  
  return teamObj;
}

// Create team
router.post('/', async (req, res) => {
  try {
    // Validate that the referenced office exists
    if (req.body.work_place) {
      const office = await Office.findById(req.body.work_place);
      if (!office) {
        return res.status(400).json({ error: 'Referenced office not found' });
      }
    }

    const team = new Team(req.body);
    await team.save();
    
    // Return team with office details
    const teamWithOffice = await getTeamWithOffice(team);
    res.json(teamWithOffice);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get team by no_team with office details
router.get('/', async (req, res) => {
  try {
    const teams = await Team.find();
    
    // Get office details for each team
    const teamsWithOffice = await Promise.all(
      teams.map(team => getTeamWithOffice(team))
    );
    
    res.json(teamsWithOffice);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get team by no_team with office details
router.get('/:no_team', async (req, res) => {
  try {
    const noTeam = Number(req.params.no_team);
    if (isNaN(noTeam)) return res.status(400).json({ error: 'Invalid team number' });

    const team = await Team.findOne({ no_team: noTeam });
    if (!team) return res.status(404).json({ error: 'Team not found' });

    // Return team with office details
    const teamWithOffice = await getTeamWithOffice(team);
    res.json(teamWithOffice);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update team
router.put('/:no_team', async (req, res) => {
  try {
    const noTeam = Number(req.params.no_team);
    if (isNaN(noTeam)) return res.status(400).json({ error: 'Invalid team number' });

    // If updating work_place, validate the office exists
    if (req.body.work_place) {
      const office = await Office.findById(req.body.work_place);
      if (!office) {
        return res.status(400).json({ error: 'Referenced office not found' });
      }
    }

    const team = await Team.findOneAndUpdate(
      { no_team: noTeam },
      { ...req.body, updated_at: new Date() },
      { new: true }
    );

    if (!team) return res.status(404).json({ error: 'Team not found' });

    // Return team with office details
    const teamWithOffice = await getTeamWithOffice(team);
    res.json(teamWithOffice);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;