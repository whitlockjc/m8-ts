// Public adapter paths -> canonical schema fields. Limits/counts are not duplicated.
module.exports=function(c){
 const rules={};const camel=s=>s.replace(/_([a-z0-9])/g,(_,x)=>x.toUpperCase());
 const get=ref=>{if(!c[ref])throw Error(`Missing validation schema field ${ref}`);return c[ref];};
 const add=(owner,path,ref,options={})=>{(rules[owner]??={})[path]={...get(ref),...options,source:ref};};
 const count=(o,p,r,options={})=>{const f=get(r);if(!Number.isInteger(f.count))throw Error(`Not a fixed collection: ${r}`);add(o,p,r,{length:f.count,...options});};
 const scalar=(o,p,r,options={})=>{if(get(r).min===undefined)throw Error(`Not numeric: ${r}`);add(o,p,r,options);};
 const fields=(o,p,r,aliases={})=>{for(const key of get(r).fields){const f=get(r+'.'+key);if(f.min!==undefined && !key.startsWith('unknown'))scalar(o,p+(aliases[key]||camel(key)),r+'.'+key);}};
 const size=(o,p,r)=>add(o,p,r,{stringLength:get(r).size});
 const song='song_6_6_2',seq='sequencing_6_5_0',inst='instrument_6_0_2',par='parameters_6_0_1',mod='modulation_6_0_1',mix='mixer_effects_6_6_2',proj='project_6_5_0';
 for(const [key,field] of Object.entries({instruments:'instruments',tables:'tables',phrases:'phrases',chains:'chains',grooves:'grooves',rows:'rows',scales:'scales',midiMappings:'midi_mappings'})){
  count('Song',key,song+'.'+field);
  if(get(song+'.'+field).count!==get('song_6_5_0.'+field).count)throw Error('Version-dependent constructor count needs explicit dispatch');
 }
 count('Song','eqs',song+'.eqs.instrument');
 for(const key of ['tempo','transpose','groove'])scalar('Song',key,proj+'.settings.'+key);
 scalar('Song','liveQuantize.steps',proj+'.settings.live_quantize',{min:1});
 scalar('Song','scaleIndex',proj+'.settings.scale',{max:get(song+'.scales').count-1});
 scalar('Song','key',proj+'.settings.scale',{max:15}); // high nibble, documented packed selector
 size('Song','name',proj+'.settings.name');
 for(const key of ['name','tempo','transpose','groove','scaleIndex','key','liveQuantize.steps'])(rules.SongSettings??={})[key]=rules.Song[key];
 count('Table','rows','table_6_0_1.rows');count('TableRow','fx','table_6_0_1.row.fx');
 fields('TableRow','','table_6_0_1.row');fields('FX','','fx_slot');
 count('Phrase','rows',seq+'.phrase.steps');count('PhraseRow','fx',seq+'.phrase_step.fx');fields('PhraseRow','',seq+'.phrase_step');
 count('Chain','rows',seq+'.chain.rows');fields('ChainRow','',seq+'.chain_row');
 scalar('SongRowTrack','chain',seq+'.row.tracks',{nullSentinel:true});
 count('SongRow','tracks',seq+'.row.tracks');scalar('SongRow','tracks.*',seq+'.row.tracks');
 count('SongRow','bookmarks.tracks',seq+'.row.tracks');scalar('SongRow','bookmarks.trackMask',song+'.bookmark_row.track_mask');
 scalar('SongRow','bookmarkColor',song+'.row_bookmark_color.color');
 count('Groove','steps',seq+'.groove.steps');scalar('Groove','steps.*',seq+'.groove.steps');
 count('Groove','swing',seq+'.groove.steps',{length:get(seq+'.groove.steps').count/2});
 // Ratio-derived value, not stored: bounds follow nonnegative pair percentages.
 rules.Groove['swing.*']={min:0,max:100,integer:false,source:seq+'.groove.steps (pair ratio)'};
 count('Scale','intervals','scale_4_0_1.intervals');scalar('Scale','enabledNotes','scale_4_0_1.enabled_notes');
 scalar('Scale','tuningOffsetHz','scale_4_0_1.tuning_offset');scalar('Scale','tuningHz','scale_4_0_1.tuning_offset',{offset:440});size('Scale','name','scale_4_0_1.name');
 scalar('ScaleInterval','offsetHundredths','scale_4_0_1.interval.offset');scalar('ScaleInterval','offset','scale_4_0_1.interval.offset',{scale:100});
 fields('Color','','theme_1_0_2.color');
 for(const key of ['frequency','q'])scalar('EQBand',key,'eq_6_5_0.band.'+key);
 scalar('EQBand','gainHundredths','eq_6_5_0.band.gain');scalar('EQBand','gain','eq_6_5_0.band.gain',{scale:100});
 scalar('EQBand','type','eq_6_5_0.band.filter_type');scalar('EQBand','mode','eq_6_5_0.band.filter_mode');
 for(const [cls,local] of [['ModFX','mod_fx'],['Delay','delay'],['Reverb','reverb']])fields(cls,'',mix+'.'+local);
 scalar('ModFX','type',mix+'.effects_and_scope.mod_fx_type');
 for(const [path,key] of Object.entries({volume:'mix',ott:'ott',softClip:'soft_clip','limiter.amount':'limiter','limiter.attack':'limiter_attack','limiter.release':'limiter_release','djFilter.cutoff':'dj_filter','djFilter.resonance':'dj_filter_resonance','djFilter.type':'dj_filter_type'}))scalar('Mixer',path,mix+'.mixer.'+key);
 scalar('MixerTrack','volume',mix+'.mixer.track_volumes');
 count('Mixer','trackVolumes',mix+'.mixer.track_volumes');scalar('Mixer','trackVolumes.*',mix+'.mixer.track_volumes');count('Mixer','display.trackVolumes',mix+'.mixer.track_volumes');
 fields('Mixer','sends.',mix+'.sends');
 for(const [name,key] of [['analog','analog'],['analogDualMono','analog_dual_mono'],['usb','usb']]){
  scalar('Mixer','inputs.'+name+'.volume',mix+'.mixer.'+key+'_input_volume');fields('Mixer','inputs.'+name+'.sends.',mix+'.sends');
 }
 fields('Mixer','ottDetails.',mix+'.mix_limiter_scope',{ott_time:'time',ott_color:'color'});
 for(const [name,prefix] of [['MixerSendsParameters','sends.'],['MixerLimiterParameters','limiter.'],['MixerDJFilterParameters','djFilter.'],['MixerOTTParameters','ottDetails.']]) {
  rules[name]=Object.fromEntries(Object.entries(rules.Mixer).filter(([path])=>path.startsWith(prefix)).map(([path,rule])=>[path.slice(prefix.length),rule]));
 }
 rules.USBInputParameters=Object.fromEntries(Object.entries(rules.Mixer).filter(([p])=>p.startsWith('inputs.usb.')).map(([p,r])=>[p.slice(11),r]));
 rules.AnalogInputParameters={volume:rules.Mixer['inputs.analog.volume'],dualMonoVolume:{...rules.Mixer['inputs.analogDualMono.volume'],nullSentinel:true}};
 for(const [p,r] of Object.entries(rules.Mixer)){if(p.startsWith('inputs.analog.sends.')) rules.AnalogInputParameters[p.slice(14)]=r;if(p.startsWith('inputs.analogDualMono.sends.')) rules.AnalogInputParameters['dualMonoSends.'+p.slice('inputs.analogDualMono.sends.'.length)]=r;}
 rules.MixerOTTParameters.amount=rules.Mixer.ott;
 for(const [path,key] of Object.entries({'recording.noteChannel':'record_note_channel','recording.velocity':'record_velocity','recording.delayKill':'record_delay_kill',controlMapChannel:'control_map_channel',songRowCueChannel:'song_row_cue_channel',programChange:'program_change',mode:'mode'}))scalar('MIDISettings',path,proj+'.midi.'+key);
 count('MIDISettings','trackInput',proj+'.midi.track_midi_input_channels');scalar('MIDISettings','trackInput.*.channel',proj+'.midi.track_midi_input_channels');scalar('MIDISettings','trackInput.*.instrument',proj+'.midi.track_midi_input_instruments');
 for(const direction of ['in','out'])for(const field of ['clock','transport'])scalar('MIDISettings','sync'+(direction==='in'?'In':'Out')+'.'+field,proj+'.sync.sync_'+direction+'_'+field);
 for(const [name,prefix] of [['MIDISyncParameters','syncIn.'],['MIDIRecordingParameters','recording.'],['MIDITrackInputParameters','trackInput.*.']])rules[name]=Object.fromEntries(Object.entries(rules.MIDISettings).filter(([key])=>key.startsWith(prefix)).map(([key,rule])=>[key.slice(prefix.length),rule]));
 rules.MIDIInputParameters={mode:rules.MIDISettings.mode,programChange:rules.MIDISettings.programChange};
 for(let track=1;track<=rules.MIDISettings.trackInput.length;track++)for(const field of ['channel','instrument'])
  rules.MIDIInputParameters[`tracks.${track}.${field}`]=rules.MIDITrackInputParameters[field];
 for(const [path,key] of Object.entries({channel:'channel',control:'control_number','range.minimum':'minimum_value','range.maximum':'maximum_value','destination.group':'destination_type','destination.index':'destination_index','destination.parameter':'destination_parameter'}))scalar('MIDIMapping',path,'midi_mapping_6_5_0.mapping.'+key);
 fields('MacrosynthParameters','', 'macrosynth_6_0_1.instrument_params');
 fields('WavsynthParameters','', 'wavsynth_6_0_1.instrument_params');
 fields('SamplerParameters','', 'sampler_6_0_1.instrument_params',{mode_value:'modeAmount'});
 add('SamplerParameters','samplePath',inst+'.sampler_body.sample_path',{stringLength:get(inst+'.sampler_body.sample_path').size-1});
 fields('CustomCC','',par+'.custom_cc');
 rules.CustomCC.value.nullSentinel=true;
 fields('ExternalParameters','','external_6_0_1.instrument_params');
 if(get('external_6_0_1.instrument_params.custom_ccs').count!==4)throw Error('External named CC properties require four schema entries');
 for(const name of ['cca','ccb','ccc','ccd']){fields('ExternalParameters',name+'.',par+'.custom_cc');rules.ExternalParameters[name+'.value'].nullSentinel=true;}
 for(const path of ['bank','programChange'])rules.ExternalParameters[path].nullSentinel=true;
 fields('MIDIOutParameters','','midi_out_6_0_1.instrument_params');
 if(get('midi_out_6_0_1.instrument_params.custom_ccs').count!==10)throw Error('MIDI Out requires ten named CC entries');
 for(const name of ['cca', 'ccb', 'ccc', 'ccd', 'cce', 'ccf', 'ccg', 'cch', 'cci', 'ccj']){fields('MIDIOutParameters',name+'.',par+'.custom_cc');for(const key of ['cc','value'])rules.MIDIOutParameters[name+'.'+key].nullSentinel=true;}
 for(const path of ['bank','programChange'])rules.MIDIOutParameters[path].nullSentinel=true;
 fields('FilterParameters','',par+'.filter_params');
 fields('AmplifierParameters','',par+'.amp_params',{amp:'amount'});
 fields('MixerParameters','',par+'.mixer_params');
 const types={Wavsynth:'wavsynth',Macrosynth:'macrosynth',Sampler:'sampler',MIDIOut:'midi_out',FMSynth:'fm_synth',Hypersynth:'hypersynth',External:'external',None:'none'};
 for(const [cls,type] of Object.entries(types)){
  size(cls,'name',inst+'.general_settings.name');if(type==='none')continue;
  scalar(cls,'transpose',inst+'.general_settings.transpose');scalar(cls,'tableTick',inst+'.general_settings.table_tic');scalar(cls,'eqIndex',inst+'.'+type+'_body.eq');
  count(cls,'modulators',inst+'.'+type+'_body.modulators');
  fields(cls,'parameters.',type+'_6_0_1.instrument_params',{algo:'algorithm',scale:'scaleIndex',mode_value:'modeAmount'});
  if(type!=='midi_out'){
   fields(cls,'filter.',par+'.filter_params');fields(cls,'amplifier.',par+'.amp_params',{amp:'amount'});fields(cls,'mixer.',par+'.mixer_params');
  }
 }
 // Public arrays assembled from named scalar records.
 const recordCount=(o,p,r)=>add(o,p,r,{length:get(r).fields.length});
 recordCount('FMSynth','parameters.operators','fm_synth_6_0_1.operator_shapes');recordCount('FMSynth','parameters.modValues','fm_synth_6_0_1.mod_values');
 scalar('FMSynth','parameters.modValues.*','fm_synth_6_0_1.mod_values.mod_1');
 for(const [path,r] of Object.entries({shape:'operator_shapes.operator_1',ratio:'operator_ratio.ratio',ratioFine:'operator_ratio.ratio_fine',level:'operator_level_feedback.level',feedback:'operator_level_feedback.feedback',modA:'operator_mod_slots.operator_1',modB:'operator_mod_slots.operator_1'}))scalar('FMSynth','parameters.operators.*.'+path,'fm_synth_6_0_1.'+r);
 scalar('FMSynthParameters','algorithm','fm_synth_6_0_1.instrument_params.algo');
 recordCount('FMSynthParameters','operators','fm_synth_6_0_1.operator_shapes');
 recordCount('FMSynthParameters','modValues','fm_synth_6_0_1.mod_values');
 scalar('FMSynthParameters','modValues.*','fm_synth_6_0_1.mod_values.mod_1');
 for(const [path,r] of Object.entries({shape:'operator_shapes.operator_1',ratio:'operator_ratio.ratio',ratioFine:'operator_ratio.ratio_fine',level:'operator_level_feedback.level',feedback:'operator_level_feedback.feedback',modA:'operator_mod_slots.operator_1',modB:'operator_mod_slots.operator_1'})){
  scalar('FMSynthOperatorParameters',path,'fm_synth_6_0_1.'+r);
  scalar('FMSynthParameters','operators.*.'+path,'fm_synth_6_0_1.'+r);
 }
 scalar('ChordInterval','value','hypersynth_6_0_1.chord_intervals.interval_1');
 scalar('Chord','enabledIntervals','hypersynth_6_0_1.chord.enabled_intervals');
 recordCount('Chord','intervals','hypersynth_6_0_1.chord_intervals');
 scalar('Chord','intervals.*','hypersynth_6_0_1.chord_intervals.interval_1');
 fields('HypersynthParameters','','hypersynth_6_0_1.instrument_params',{scale:'scaleIndex'});
 scalar('HypersynthParameters','shape',inst+'.hypersynth_body.shape');
 count('HypersynthParameters','chords',inst+'.hypersynth_body.chords');
 scalar('HypersynthParameters','currentChord.index','hypersynth_6_0_1.current_chord.index');
 for(const prefix of ['currentChord','chords.*']){recordCount('HypersynthParameters',prefix+'.intervals','hypersynth_6_0_1.chord_intervals');scalar('HypersynthParameters',prefix+'.intervals.*','hypersynth_6_0_1.chord_intervals.interval_1');}
 scalar('HypersynthParameters','chords.*.enabledIntervals','hypersynth_6_0_1.chord.enabled_intervals');
 scalar('Hypersynth','parameters.shape',inst+'.hypersynth_body.shape');count('Hypersynth','parameters.chords',inst+'.hypersynth_body.chords');
 scalar('Hypersynth','parameters.currentChord.index','hypersynth_6_0_1.current_chord.index');
 for(const prefix of ['parameters.currentChord','parameters.chords.*']){recordCount('Hypersynth',prefix+'.intervals','hypersynth_6_0_1.chord_intervals');scalar('Hypersynth',prefix+'.intervals.*','hypersynth_6_0_1.chord_intervals.interval_1');}
 scalar('Hypersynth','parameters.chords.*.enabledIntervals','hypersynth_6_0_1.chord.enabled_intervals');
 for(const [cls,type] of [['External','external'],['MIDIOut','midi_out']]){count(cls,'parameters.customCcs',type+'_6_0_1.instrument_params.custom_ccs');fields(cls,'parameters.customCcs.*.',par+'.custom_cc');}
 add('Sampler','parameters.samplePath',inst+'.sampler_body.sample_path',{stringLength:get(inst+'.sampler_body.sample_path').size-1});
 for(const [cls,type] of [['AHDEnvelope','ahd_env'],['ADSREnvelope','adsr_env'],['DrumEnvelope','drum_env'],['LFO','lfo'],['TriggerEnvelope','trig_env'],['Tracking','tracking']]){
  scalar(cls,'destination',mod+'.slot.destination');scalar(cls,'amount',mod+'.slot.amount');fields(cls,'parameters.',mod+'.'+type+'_params');fields(cls+'Parameters','',mod+'.'+type+'_params');
 }
 // These adapters represent the all-ones unset byte as null, not as a number.
 for(const [owner,path] of [['TableRow','volume'],['PhraseRow','volume'],['PhraseRow','instrument'],['ChainRow','phrase'],['SongRow','tracks.*'],['Groove','steps.*'],['External','parameters.bank'],['External','parameters.programChange'],['External','parameters.customCcs.*.value'],['MIDIOut','parameters.bank'],['MIDIOut','parameters.programChange'],['MIDIOut','parameters.customCcs.*.cc'],['MIDIOut','parameters.customCcs.*.value']])rules[owner][path].nullSentinel=true;
 return rules;
};
