#!/usr/bin/env node
/**
 * Health Vibe AI - Developer Tooling & Automation CLI
 * Usage:
 *   node scripts/dev-cli.js check-env
 *   node scripts/dev-cli.js train-model [--specialty <name>] [--epochs <N>]
 *   node scripts/dev-cli.js scaffold --id <id> --name-en <en> --name-ar <ar> --specialist <role>
 *   node scripts/dev-cli.js validate <filepath>
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { ClinicalModuleScaffolder } = require('../backend/clinical-module-scaffolder');

const scaffolder = new ClinicalModuleScaffolder();

function printHelp() {
  console.log(`
=============================================================================
Health Vibe AI - Developer Command-Line Interface (CLI)
=============================================================================

COMMANDS:
  check-env                     Inspect local development environment, Node, and ports
  train-model                   Simulate ML model training, Platt scaling & SHA-256 hash
  scaffold                      Scaffold a new clinical disease specialty module
  validate <file>               Scan a JSON/JS file for Zero-PHI compliance (Law 151/2020)

SCAFFOLD OPTIONS:
  --id <snake_case_id>          Unique module identifier (e.g. diabetes_mellitus)
  --name-en <string>            English specialty name (e.g. "Diabetes Mellitus")
  --name-ar <string>            Arabic specialty name (e.g. "داء السكري")
  --specialist <role>           Specialist role (e.g. "Endocrinologist")

EXAMPLES:
  node scripts/dev-cli.js check-env
  node scripts/dev-cli.js train-model --specialty respiratory --epochs 10
  node scripts/dev-cli.js scaffold --id diabetes --name-en "Diabetes Mellitus" --name-ar "داء السكري" --specialist "Endocrinologist"
`);
}

function parseArgs(args) {
  const parsed = { command: args[0] || 'help', flags: {} };
  for (let i = 1; i < args.length; i++) {
    if (args[i].startsWith('--')) {
      const key = args[i].slice(2);
      const val = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : true;
      parsed.flags[key] = val;
    } else if (!parsed.target) {
      parsed.target = args[i];
    }
  }
  return parsed;
}

function run() {
  const { command, flags, target } = parseArgs(process.argv.slice(2));

  switch (command.toLowerCase()) {
    case 'check-env': {
      console.log('\n🔍 Inspecting Local Development Environment...\n');
      const env = scaffolder.checkEnvironment();
      console.log(`Node Runtime: ${env.nodeVersion}`);
      console.log(`Status:       ${env.healthy ? '✅ READY FOR LOCAL DEVELOPMENT' : '⚠️ WARNINGS FOUND'}\n`);
      console.log('Checklist:');
      env.checklist.forEach(item => {
        const icon = item.status === 'PASS' ? '✅' : (item.status === 'WARN' ? '⚠️' : '❌');
        console.log(`  ${icon} [${item.status}] ${item.check} - ${item.details}`);
      });
      console.log('\nRecommended Local Service Ports:');
      env.recommendedPorts.forEach(p => {
        console.log(`  • Port ${p.port}: ${p.name}`);
      });
      console.log('');
      break;
    }

    case 'train-model': {
      const specialty = flags.specialty || 'respiratory_triage';
      const epochs = parseInt(flags.epochs || '10', 10);
      console.log(`\n🧠 Initiating Model Training Simulation [Specialty: ${specialty}, Epochs: ${epochs}]...\n`);
      const result = scaffolder.executeModelTrainingWorkflow({ targetSpecialty: specialty, epochs });
      console.log(`✅ Model Training Completed Successfully:`);
      console.log(`  • Model Identifier:       ${result.modelId}`);
      console.log(`  • Calibration Temp:       ${result.calibrationTemperature}`);
      console.log(`  • Final Cross-Entropy:    ${result.finalMetrics.loss}`);
      console.log(`  • Final ECE (Expected):   ${result.finalMetrics.ece}`);
      console.log(`  • SHA-256 Weight Hash:    ${result.weightSha256}`);
      console.log(`\n💡 To register in production, set ML_MODEL_SINGLETON_WEIGHT_HASH=${result.weightSha256}\n`);
      break;
    }

    case 'scaffold': {
      const id = flags.id || 'new_disease_module';
      const nameEn = flags['name-en'] || 'New Disease Specialty';
      const nameAr = flags['name-ar'] || 'وحدة تخصصية جديدة';
      const specialist = flags.specialist || 'Consultant Specialist';

      console.log(`\n🏗️ Scaffolding Clinical Specialty Module [${id}]...\n`);
      const scaffoldResult = scaffolder.scaffoldDiseaseModule({
        moduleId: id,
        nameEn,
        nameAr,
        specialistRole: specialist,
        redFlagSymptoms: ['acute_emergency_symptom'],
        biomarkers: [{ id: 'primary_biomarker', unit: 'standard_unit' }]
      });

      console.log(`✅ Module Structure Generated:`);
      console.log(`  • Target Service:   ${scaffoldResult.generatedFiles.serviceFile}`);
      console.log(`  • Target Test:      ${scaffoldResult.generatedFiles.testFile}`);
      console.log(`  • Question Schema:  ${scaffoldResult.generatedFiles.questionsFile}`);
      console.log(`  • Governance Rules: ${scaffoldResult.generatedFiles.rulesFile}`);
      console.log(`  • Archetypes Count: ${scaffoldResult.canonicalArchetypes.length} (100% Zero-PHI Compliant)`);
      console.log(`  • SHA-256 Ruleset:  ${scaffoldResult.ruleset.sha256}\n`);
      break;
    }

    case 'validate': {
      const filePath = target || flags.file;
      if (!filePath) {
        console.error('❌ Please specify a file path to validate. Example: node scripts/dev-cli.js validate dataset/development_dataset.json');
        process.exit(1);
      }
      if (!fs.existsSync(filePath)) {
        console.error(`❌ File not found: ${filePath}`);
        process.exit(1);
      }
      const content = fs.readFileSync(filePath, 'utf8');
      const check = scaffolder.detectPhiViolations(content);
      if (check.compliant) {
        console.log(`✅ [VALID] File is 100% compliant with Egyptian Law 151/2020 (Zero-PHI).`);
      } else {
        console.error(`❌ [FAILED] PHI Violations Detected:`);
        check.violations.forEach(v => console.error(`  - ${v.message}`));
        process.exit(1);
      }
      break;
    }

    case 'security-audit': {
      const defaultAuditPath = path.join(__dirname, '../package.json');
      const filePath = target || flags.file || defaultAuditPath;
      if (!fs.existsSync(filePath)) {
        console.error(`❌ Target file not found: ${filePath}`);
        process.exit(1);
      }
      const content = fs.readFileSync(filePath, 'utf8');
      console.log(`\n🛡️ Running 5-Pillar Security Audit on: ${filePath}...\n`);
      const audit = scaffolder.auditModuleSecurity(content);
      if (audit.passed) {
        console.log(`✅ [AUDIT PASSED] Target is 100% clean:`);
        console.log(`  • Zero-PHI Compliant:     YES (Egyptian Law 151/2020)`);
        console.log(`  • Zero Secret Leaks:      YES (No credentials/keys detected)`);
        console.log(`  • Cross-Site Scripting:   CLEAN (No script injections)\n`);
      } else {
        console.error(`❌ [AUDIT FAILED] Security violations found:`);
        audit.issues.forEach(issue => console.error(`  - ${issue}`));
        process.exit(1);
      }
      break;
    }

    case 'help':
    default:
      printHelp();
      break;
  }
}

if (require.main === module) {
  run();
}

module.exports = { run, parseArgs };
