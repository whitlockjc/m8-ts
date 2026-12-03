// Regression fixtures span both families. This adapter supplies explicit contexts
// to older focused tests; production constructors never infer context from data.
function fixtureSchema(value, name) {
 if(value?.schema)return {schemaVersion:value.schema.version};
 if(name==='Song')return {schemaVersion:value?.effects?.schema?.version || (value?.rows?.[0]?.bookmarkColor===null?'6.5.0':'6.6.2')};
 if(name==='SongRow')return {schemaVersion:value?.bookmarkColor===null?'6.5.0':'6.6.2'};
 return {schemaVersion:value?.parameters?.schema?.version || value?.table?.instrument?.schema?.version || '6.0.2'};
}
function fixtureConstruct(Type, value) { return new Type(value,fixtureSchema(value,Type.name)); }
module.exports={fixtureSchema,fixtureConstruct};
// Author shared known controls in the destination layout for tests unrelated to
// conversion. This deliberately is not a production conversion operation.
function instrumentForSong(song, instrument) {
 const version=song.instruments[0].schema.version;
 if(instrument.schema.version===version)return instrument;
 const {type,metadata,...options}=instrument;
 if(type==='none')return new instrument.constructor({name:instrument.name},{schemaVersion:version});
 if(type==='midi_out')for(const key of ['filter','amplifier','mixer'])delete options[key];
 return new instrument.constructor(options,{schemaVersion:version});
}
module.exports.instrumentForSong=instrumentForSong;
