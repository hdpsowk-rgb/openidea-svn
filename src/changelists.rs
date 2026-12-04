//! SVN owns file membership. Only empty list names and the active list are plugin preferences.
use crate::svn::{self, Entry};
use openidea_plugin::{Error, host};
use serde::{Deserialize, Serialize};

#[derive(Clone, Default, Deserialize, Serialize)]
pub struct Lists {
    pub names: Vec<String>,
    pub active: Option<String>,
}
pub fn validate_name(name: &str) -> Result<(), String> {
    if name.trim().is_empty()
        || name.len() > 200
        || name.starts_with('-')
        || name.chars().any(char::is_control)
    {
        return Err("列表名称不能为空，不能以 - 开头或包含控制字符，最多 200 字节。".into());
    }
    Ok(())
}
impl Lists {
    pub fn load(root: &str) -> Self {
        host::storage::get(&format!("changelists:{root}"))
            .ok()
            .flatten()
            .and_then(|s| serde_json::from_str::<Self>(&s).ok())
            .filter(|s| {
                s.names.len() <= 100
                    && s.names.iter().all(|n| validate_name(n).is_ok())
                    && s.active.as_ref().is_none_or(|n| s.names.contains(n))
            })
            .unwrap_or_default()
    }
    pub fn save(&self, root: &str) -> Result<(), Error> {
        host::storage::set(
            &format!("changelists:{root}"),
            &serde_json::to_string(self).map_err(|e| Error::Failed(e.to_string()))?,
        )
    }
    pub fn discover(&mut self, entries: &[Entry]) {
        for name in entries.iter().filter_map(|e| e.changelist.as_ref()) {
            if self.names.len() < 100 && validate_name(name).is_ok() && !self.names.contains(name) {
                self.names.push(name.clone());
            }
        }
    }
    pub fn discover_names(&mut self, names: Vec<String>) {
        for name in names {
            if self.names.len() < 100 && validate_name(&name).is_ok() && !self.names.contains(&name)
            {
                self.names.push(name);
            }
        }
    }
    pub fn create(&mut self, name: &str) -> Result<(), String> {
        validate_name(name)?;
        if self.names.contains(&name.to_owned()) {
            return Err("列表已存在。".into());
        }
        if self.names.len() >= 100 {
            return Err("最多保留 100 个列表。".into());
        }
        self.names.push(name.into());
        Ok(())
    }
}
pub fn command(paths: &[String], name: Option<&str>) -> Result<Vec<String>, String> {
    if paths.is_empty() || paths.len() > 200 {
        return Err("请选择 1–200 个已跟踪文件。".into());
    }
    let mut args = vec!["changelist".into()];
    if let Some(name) = name {
        validate_name(name)?;
        args.push(name.into());
    } else {
        args.push("--remove".into());
    }
    args.extend([
        "--depth".into(),
        "empty".into(),
        "--non-interactive".into(),
        "--".into(),
    ]);
    for path in paths {
        args.push(svn::target(path)?);
    }
    Ok(args)
}
